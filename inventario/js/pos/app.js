// El POS de bodega: pantallas. Lo que se guarda y lo que viaja está en datos.js; las reglas, en documentos.js.
import * as D from './datos.js?v=116';
import { S } from './datos.js?v=116';
import * as P from '../documentos.js?v=116';
import * as G from '../empleados.js?v=116';
import * as L from '../logica.js?v=116';
import { PINES_DEMO } from '../ejemplo.js?v=116';
import { abrirCamara, reducir, CAMARA } from '../camara.js?v=116';
import { TAMANOS, etiqueta, imprimirQr } from './etiqueta.js?v=116';

const $ = (s, en = document) => en.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cifra = n => Number(n).toLocaleString('en-US', { maximumFractionDigits: 3 });
const app = $('#app');

const ICONOS = {
  recibir: 'M12 3v11m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2',
  despachar: 'M12 15V4m0 0L8 8m4-4l4 4M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2',
  trasladar: 'M4 8h15m0 0l-4-4m4 4l-4 4M20 16H5m0 0l4-4m-4 4l4 4',
  contar: 'M9 5h11M9 12h11M9 19h11M4 5l1 1 2-2M4 12l1 1 2-2M4 19l1 1 2-2',
  devolucion: 'M9 8L4 13l5 5M4 13h11a5 5 0 000-10h-2',
  danado: 'M12 9v4m0 4h.01M10.3 3.9L2.4 18a2 2 0 001.7 3h15.800a2 2 0 001.700-3L13.700 3.900a2 2 0 00-3.400 0z',
  buscar: 'M11 18a7 7 0 100-14 7 7 0 000 14zm9 2l-4-4', aviso: 'M6 9a6 6 0 1112 0c0 6 2 7 2 7H4s2-1 2-7m4 11h4',
  cierre: 'M12 21a9 9 0 100-18 9 9 0 000 18zm0-14v5l3 2', atras: 'M15 5l-7 7 7 7', cambiar: 'M15 7a3 3 0 11-6 0 3 3 0 016 0zM5 21a7 7 0 0114 0',
  candado: 'M7 11V8a5 5 0 0110 0v3M6 11h12v9H6z', ok: 'M5 13l4 4L19 7', tema: 'M20 14.500A8 8 0 019.500 4 8 8 0 1020 14.500z',
};
const icono = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONOS[n]}"/></svg>`;
const LOGO = `<svg class="logo" viewBox="9 9 30 30" aria-hidden="true"><mask id="cruce" maskUnits="userSpaceOnUse" x="0" y="0" width="48" height="48"><rect width="48" height="48" fill="#fff"/><path d="M27.5 24A8.5 8.5 0 0 1 19 32.5" fill="none" stroke="#000" stroke-width="7.6"/></mask><g transform="rotate(-35 24 24)" fill="none" stroke-width="4.4"><circle class="anillo-1" cx="19" cy="24" r="8.5"/><circle class="anillo-2" cx="29" cy="24" r="8.5" mask="url(#cruce)"/></g></svg>`;

const TAREAS = [['recibir', 'Recibir', 'Lo que llegó'], ['despachar', 'Despachar', 'Sale de aquí'], ['trasladar', 'Trasladar', 'A otra bodega'],
  ['contar', 'Contar', 'Por área'], ['devolucion', 'Devolución', 'Entra o sale'], ['danado', 'Dañado', 'Con foto']];
const NOMBRE_DE = { recibir: 'la recepción', despachar: 'el despacho', trasladar: 'el traslado', devolucion: 'la devolución', danado: 'lo dañado' };
const CONFIRMAR = { recibir: 'Confirmar recepción', despachar: 'Confirmar despacho', trasladar: 'Enviar traslado', contar: 'Guardar conteo', devolucion: 'Confirmar devolución', danado: 'Sacar lo dañado' };

const ui = { revinculando: false, pantalla: 'entrar', yo: '', quien: '', pin: '', aviso: '', pestana: 'hacer', borrador: null, buscar: '', categoria: '', encargado: null };
let E = null;            // la bodega con lo pendiente ya aplicado

const persona = () => E?.empleados.find(e => e.id === ui.yo);
const puede = p => G.puedePos(E, persona(), p);
const producto = id => E.productos.find(p => p.id === id);
/** Cómo se llama lo que está por llegar. */
const tituloDe = x => x.clase === 'traslado' ? `Traslado desde ${x.de}` : x.clase === 'pedido' ? `Pedido ${x.numero} · ${x.de}` : `${x.numero} de ${x.de}`;
const hay = p => p.stock[E.bodega] || 0;
const cantidadEn = (p, n) => `${cifra(n)} ${L.plural(n, p.unidad || 'unidad')}`;
const corta = hora => `${hora?.fecha === D.hoy() ? '' : hora?.fecha?.slice(8) + '/' + hora?.fecha?.slice(5, 7) + ' '}${hora?.hora ?? ''}`;

// ---------- diálogos y avisos ----------
function dialogo(html, clase = '') {
  const d = document.createElement('dialog');
  d.className = clase;
  d.innerHTML = html;
  document.body.append(d);
  d.addEventListener('close', () => { d.remove(); if (ui.atrasado) { ui.atrasado = false; pintar(); } });
  d.addEventListener('click', ev => { if (ev.target.closest('[data-cerrar]')) d.close(); });
  d.showModal();
  return d;
}
let reloj = 0;
function avisar(texto, malo = false) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = texto;
  t.className = malo ? 'malo ver' : 'ver';
  clearTimeout(reloj);
  reloj = setTimeout(() => t.classList.remove('ver'), malo ? 6000 : 3500);
  (document.querySelector('dialog[open]') ?? document.body).append(t);
}
const preguntar = (titulo, texto, si, no = 'Volver') => new Promise(ok => {
  const d = dialogo(`<h2>${esc(titulo)}</h2><p>${texto}</p><div class="pie"><button class="btn-linea" data-cerrar>${esc(no)}</button><button class="btn" data-si>${esc(si)}</button></div>`);
  let respuesta = false;
  $('[data-si]', d).onclick = () => { respuesta = true; d.close(); };
  d.addEventListener('close', () => ok(respuesta));
});

// ---------- pintar ----------
export function pintar() {
  if (document.querySelector('dialog[open]')) { ui.atrasado = true; return; }
  const foco = document.activeElement?.id, valor = document.activeElement?.value, punto = document.activeElement?.selectionStart;
  const rodado = ['.lista-doc', '.tarjetas', '.cuerpo'].map(s => [s, $(s)?.scrollTop ?? 0]);
  E = S.vista && !S.cortada ? D.actual() : null;
  if (S.cortada) app.innerHTML = ui.revinculando ? pantallaVincular() : pantallaCortada();
  else if (!S.conexion) app.innerHTML = pantallaVincular();
  else if (!E) app.innerHTML = `<p class="cargando">Trayendo los datos de la bodega…<br><button class="btn-linea" data-a="reintentar">Reintentar</button></p>`;
  else {
    if (ui.yo && !G.entraEn(persona(), E.bodega)) ui.yo = '';
    if (!ui.yo) app.innerHTML = pantallaEntrar();
    else if (ui.pantalla === 'trabajo' && ui.borrador) app.innerHTML = pantallaTrabajo();
    else if (ui.pantalla === 'cierre') app.innerHTML = pantallaCierre();
    else app.innerHTML = pantallaInicio();
  }
  for (const caja of document.querySelectorAll('[data-temas]')) caja.innerHTML = window.temasHTML();
  for (const [s, y] of rodado) if ($(s)) $(s).scrollTop = y;
  if (foco) { const x = document.getElementById(foco); if (x) { x.value = valor; x.focus(); try { x.setSelectionRange(punto, punto); } catch (_) { /* sin cursor */ } } }
  ponerFotos();
}
function ponerFotos(en = document) {
  for (const hueco of en.querySelectorAll('[data-foto]')) D.foto(hueco.dataset.foto).then(d => { if (d) hueco.innerHTML = `<img src="${esc(d)}" alt="">`; });
}

const estadoRed = () => !S.enLinea ? `<span class="red mala">Sin internet${S.cola.length ? ` · ${S.cola.length} sin subir` : ''}</span>`
  : S.cola.length ? `<span class="red">Subiendo ${S.cola.length}…</span>` : `<span class="red buena">${D.DEMO ? 'Demostración' : 'Al día'}</span>`;
const botonTema = `<button class="icono" data-a="tema" aria-label="Claro u oscuro">${icono('tema')}</button>`;
function cabecera(titulo, atras = false) {
  const p = persona();
  return `<header class="arriba">
    ${atras ? `<button class="icono" data-a="atras" aria-label="Volver">${icono('atras')}</button>` : LOGO}
    <div class="donde"><b>${esc(titulo)}</b><span>${esc(E.bodega)} · ${esc(S.conexion.tablet.nombre)}</span></div>
    ${estadoRed()}
    ${botonTema}
    <div class="quien"><b>${esc(p.nombre)}</b><span>${esc(G.rolDe(E, p)?.nombre ?? '')}</span></div>
    <button class="btn-linea cambiar" data-a="cambiar">${icono('cambiar')}<span>Cambiar de persona</span></button>
  </header>`;
}

// ---------- 1. vincular ----------
function pantallaVincular() {
  const marca = `<div class="marca-grande">${LOGO}<span><small>ENLAZA</small><b>Bodega<i>.</i></b></span></div>`;
  if (ui.encargado) return `<main class="centro"><form class="tarjeta angosta" data-f="conectar">${marca}
    <h1>¿En qué bodega se queda esta tablet?</h1>
    <div class="fichas" role="radiogroup" aria-label="Bodega">${ui.encargado.bodegas.map((b, i) => `<label class="ficha"><input type="radio" name="bodega" value="${esc(b)}" ${i ? '' : 'checked'}><span>${esc(b)}</span></label>`).join('')}</div>
    <label class="campo">Nombre de la tablet<input name="nombre" maxlength="40" placeholder="Andén, Nevera, Mostrador…" autocomplete="off"></label>
    <p class="mal" role="alert">${esc(ui.aviso)}</p>
    <button class="btn grande">Conectar</button></form></main>`;
  return `<main class="centro"><form class="tarjeta angosta" data-f="encargado">${marca}
    <h1>Conectar esta tablet</h1>
    <p class="gris">Se hace una sola vez. Un encargado entra con su cuenta del panel; después cada quien usa su PIN.</p>
    <label class="campo">Correo<input name="correo" type="email" autocomplete="username" required></label>
    <label class="campo">Contraseña<input name="clave" type="password" autocomplete="current-password" required></label>
    <p class="mal" role="alert">${esc(ui.aviso)}</p>
    <button class="btn grande">Entrar</button></form></main>`;
}
const pantallaCortada = () => `<main class="centro"><div class="tarjeta angosta">
  <h1>Esta tablet fue desconectada</h1>
  <p>La desconectaron desde el panel. Para seguir, un encargado la conecta otra vez.</p>
  ${S.cola.length ? `<p class="mal">Quedan ${S.cola.length} ${S.cola.length === 1 ? 'documento' : 'documentos'} sin subir. Se suben al conectarla a la misma bodega.</p>` : ''}
  <button class="btn grande" data-a="revincular">Conectar otra vez</button></div></main>`;

// ---------- 2. entrar ----------
const INTENTOS = 5, CASTIGO = 60000;
const fallos = () => { try { return JSON.parse(localStorage.getItem('enlaza-pos-fallos')) ?? {}; } catch (_) { return {}; } };
/** Devuelve '' si el PIN es de esa persona, o por qué no. */
function probarPin(empleado, pin) {
  const todos = fallos(), f = todos[empleado.id] ?? { n: 0, hasta: 0 };
  if (f.hasta > Date.now()) return `Demasiados intentos. Espera ${Math.ceil((f.hasta - Date.now()) / 1000)} segundos.`;
  const bien = G.pinCoincide(empleado, pin);
  if (bien) delete todos[empleado.id];
  else todos[empleado.id] = f.n + 1 >= INTENTOS ? { n: 0, hasta: Date.now() + CASTIGO } : { n: f.n + 1, hasta: 0 };
  localStorage.setItem('enlaza-pos-fallos', JSON.stringify(todos));
  if (bien) return '';
  return f.n + 1 >= INTENTOS ? 'PIN incorrecto. Espera un minuto para probar otra vez.' : `PIN incorrecto. Te ${INTENTOS - f.n - 1 === 1 ? 'queda 1 intento' : `quedan ${INTENTOS - f.n - 1} intentos`}.`;
}
const teclas = accion => `<div class="teclado">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 'C', 0, '⌫'].map(k => `<button type="button" data-${accion}="${k}" aria-label="${k === 'C' ? 'Borrar todo' : k === '⌫' ? 'Borrar' : k}">${k}</button>`).join('')}</div>`;
const puntos = n => `<div class="puntos" aria-label="${n} de ${G.LARGO_PIN} números">${Array.from({ length: G.LARGO_PIN }, (_, i) => `<i class="${i < n ? 'lleno' : ''}"></i>`).join('')}</div>`;
function pantallaEntrar() {
  const gente = G.gentePos(E, E.bodega), elegido = gente.find(e => e.id === ui.quien);
  return `<main class="entrar">
    <header><div class="marca-grande">${LOGO}<span><small>ENLAZA</small><b>Bodega<i>.</i></b></span></div>
      <div class="donde"><b>${esc(E.bodega)}</b><span>${[E.empresa, S.conexion.tablet.nombre].filter(Boolean).map(esc).join(' · ')}</span></div>${estadoRed()}${botonTema}</header>
    <section class="nombres">
      <h1>¿Quién eres?</h1>
      <div>${gente.map(e => `<button class="persona${e.id === ui.quien ? ' elegida' : ''}" data-persona="${e.id}"><i>${esc(e.nombre.split(' ').map(x => x[0]).slice(0, 2).join(''))}</i>
        <b>${esc(e.nombre)}</b><span>${esc(e.puesto || G.rolDe(E, e)?.nombre || '')}${D.DEMO && PINES_DEMO[e.nombre] ? ` · PIN de prueba ${PINES_DEMO[e.nombre]}` : ''}</span></button>`).join('')
      || '<p class="gris">No hay nadie anotado en esta bodega. Agrégalos en el panel, en Equipo.</p>'}</div>
    </section>
    <section class="pin">
      <h2>${elegido ? `PIN de ${esc(elegido.nombre.split(' ')[0])}` : 'Toca tu nombre'}</h2>
      ${puntos(ui.pin.length)}
      <p class="mal" role="alert">${esc(ui.aviso)}</p>
      ${teclas('tecla')}
    </section></main>`;
}
function tecla(k) {
  if (!ui.quien) { ui.aviso = 'Primero toca tu nombre.'; return pintar(); }
  ui.pin = k === 'C' ? '' : k === '⌫' ? ui.pin.slice(0, -1) : (ui.pin + k).slice(0, G.LARGO_PIN);
  ui.aviso = '';
  if (ui.pin.length === G.LARGO_PIN) {
    const e = E.empleados.find(e => e.id === ui.quien), no = probarPin(e, ui.pin);
    ui.pin = '';
    if (no) ui.aviso = no;
    else {
      Object.assign(ui, { yo: e.id, quien: '', pantalla: 'inicio', pestana: 'hacer' });
      pintar();
      return retomar();
    }
  }
  pintar();
}
/** Si quedó algo sin confirmar, se pregunta antes de empezar otra cosa. */
async function retomar() {
  const b = await D.leerBorrador();
  if (!b?.lineas?.length) return;
  const autor = E.empleados.find(e => e.id === b.persona);
  const si = await preguntar(`Quedó ${P.TIPOS_DOC[b.tipo][0].toLowerCase()} sin confirmar`,
    `${b.persona === ui.yo ? 'Lo dejaste' : `Lo dejó ${esc(autor?.nombre ?? 'otra persona')}`} con ${b.lineas.length} ${L.plural(b.lineas.length, 'producto')}.`, 'Seguir con eso', 'Descartar');
  if (!si) return D.guardarBorrador(null);
  Object.assign(ui, { borrador: { ...b, persona: ui.yo }, pantalla: 'trabajo', buscar: '', categoria: '' });
  pintar();
}
function salir() {
  Object.assign(ui, { yo: '', quien: '', pin: '', aviso: '', pantalla: 'inicio', borrador: null });
  pintar();
}

// ---------- 3. inicio ----------
const unidadesDe = lineas => cifra(lineas.reduce((s, l) => s + Number(l.cantidad || 0), 0));
function pantallaInicio() {
  const porHacer = P.porHacer(E, E.bodega), hechas = E.documentos.filter(d => d.fecha === D.hoy() || d.hora.fecha === D.hoy()).reverse(), turno = P.resumenTurno(E, E.bodega);
  const pendientes = new Set(S.cola.map(x => x.doc.id)), nota = turno.anterior;
  return `${cabecera('Inicio')}
  <main class="cuerpo inicio">
    ${S.rechazados.length ? `<div class="banda mala"><div><b>${S.rechazados.length === 1 ? 'Un documento no se pudo aplicar' : `${S.rechazados.length} documentos no se pudieron aplicar`}</b>
      <span>${S.rechazados.map(r => `${esc(P.TIPOS_DOC[r.tipo]?.[0])} de las ${esc(corta(r.hora))}: ${esc(r.error)}`).join('<br>')}</span></div><button class="btn-linea" data-a="visto">Entendido</button></div>` : ''}
    ${nota?.nota ? `<div class="banda"><div><b>Nota de ${esc(nota.quien)} al cerrar (${esc(corta(nota.hora))})</b><span>${esc(nota.nota)}</span></div></div>` : ''}
    <div class="tareas">${TAREAS.map(([t, nombre, detalle]) => `<button class="tarea" data-tarea="${t}">${icono(t)}<b>${nombre}</b><span>${detalle}</span>
      ${puede(t) ? '' : `<em title="Pide el PIN de alguien con permiso">${icono('candado')}</em>`}${t === 'recibir' && porHacer.length ? `<strong>${porHacer.length}</strong>` : ''}</button>`).join('')}</div>
    <div class="otros">
      <button class="btn-linea" data-a="buscar">${icono('buscar')}<span>Buscar producto</span></button>
      <button class="btn-linea" data-a="avisar">${icono('aviso')}<span>Avisar al encargado</span></button>
      <button class="btn-linea" data-a="cierre">${icono('cierre')}<span>Cerrar turno</span></button>
    </div>
    <div class="pestanas" role="tablist">
      <button role="tab" aria-selected="${ui.pestana === 'hacer'}" data-pestana="hacer">Por hacer <i>${porHacer.length}</i></button>
      <button role="tab" aria-selected="${ui.pestana === 'hechas'}" data-pestana="hechas">Hechas hoy <i>${hechas.length}</i></button>
    </div>
    <ul class="lista">${ui.pestana === 'hacer'
      ? porHacer.map(x => `<li><button data-recibir="${esc(x.clase)}|${esc(x.id)}"><i class="marca-tipo">${icono('recibir')}</i>
          <div><b>${esc(tituloDe(x))}</b><span>${x.lineas.map(l => `${esc(producto(l.productoId)?.nombre)} (${cifra(l.cantidad)})`).slice(0, 3).join(', ')}${x.lineas.length > 3 ? '…' : ''}</span></div>
          <em>${x.lineas.length} ${L.plural(x.lineas.length, 'producto')} · ${unidadesDe(x.lineas)}</em></button></li>`).join('') || '<li class="nada">No hay nada por recibir.</li>'
      : hechas.map(d => `<li><button data-doc="${esc(d.id)}"><i class="marca-tipo">${icono(d.tipo in ICONOS ? d.tipo : 'ok')}</i>
          <div><b>${esc(P.TIPOS_DOC[d.tipo][0])} ${pendientes.has(d.id) ? '' : esc(d.numero)}</b><span>${esc(d.quien)} · ${esc(d.hora.hora)}${d.destino ? ` · a ${esc(d.destino)}` : ''}${d.lineas.length ? ` · ${d.lineas.length} ${L.plural(d.lineas.length, 'producto')}` : ''}${d.nota && !d.lineas.length ? ` · ${esc(d.nota)}` : ''}</span></div>
          <em>${d.estado === 'anulado' ? '<u class="mal">Anulado</u>' : d.estado === 'rechazado' ? '<u class="mal">No entró</u>' : ''}${d.revisar ? '<u class="ojo">Por revisar</u>' : ''}${d.pendiente > 0 ? `<u class="ojo">Faltan ${cifra(d.pendiente)}</u>` : ''}${pendientes.has(d.id) ? '<u class="ojo">Sin subir</u>' : ''}</em></button></li>`).join('') || '<li class="nada">Todavía no se ha hecho nada hoy.</li>'}</ul>
  </main>`;
}

// ---------- 4. la pantalla de trabajo ----------
async function empezar(tipo, origen = null) {
  if (tipo === 'recibir' && !origen) {
    const lista = P.porHacer(E, E.bodega);
    if (lista.length === 1) origen = { clase: lista[0].clase, id: lista[0].id };
    else if (lista.length) { ui.pestana = 'hacer'; pintar(); avisar('Toca abajo lo que llegó.'); return $('.pestanas')?.scrollIntoView({ behavior: 'smooth' }); }
    else return avisar('No hay nada por recibir. Si llegó algo sin aviso, avísale al encargado.');
  }
  const b = { tipo, persona: ui.yo, lineas: [], destino: '', sentido: 'entra', con: '', motivo: '', nota: '', area: '', fotos: {}, origen };
  if (tipo === 'recibir') {
    const x = P.porHacer(E, E.bodega).find(x => x.clase === origen.clase && x.id === origen.id);
    if (!x) return avisar('Eso ya no está por recibir.');
    b.titulo = tituloDe(x);
    const juntas = new Map();
    for (const l of x.lineas) juntas.set(l.productoId, (juntas.get(l.productoId) ?? 0) + Number(l.cantidad));
    b.lineas = [...juntas].map(([productoId, esperado]) => ({ productoId, esperado, cantidad: '' }));
  }
  Object.assign(ui, { borrador: b, pantalla: 'trabajo', buscar: '', categoria: '' });
  if (tipo !== 'recibir') D.guardarBorrador(b);
  pintar();
}
const cambiarBorrador = () => { D.guardarBorrador(ui.borrador); pintar(); };

/** Los productos que se ofrecen a la derecha según lo que se está haciendo. */
function ofrecidos() {
  const b = ui.borrador, texto = L.sinTildes(ui.buscar);
  let lista = E.productos;
  if (b.tipo === 'recibir') lista = lista.filter(p => b.lineas.some(l => l.productoId === p.id));
  if (b.tipo === 'contar' && b.area) lista = lista.filter(p => p.lugar?.[E.bodega] === b.area);
  if (['despachar', 'trasladar', 'danado'].includes(b.tipo)) lista = lista.filter(p => hay(p) > 0 || texto);
  if (ui.categoria) lista = lista.filter(p => L.categoriaDe(p) === ui.categoria);
  if (texto) lista = lista.filter(p => L.sinTildes(`${p.nombre} ${p.codigo} ${L.categoriaDe(p)} ${Object.values(p.campos ?? {}).join(' ')}`).includes(texto));
  return lista;
}
function tarjetas() {
  const b = ui.borrador, lista = ofrecidos();
  return lista.slice(0, 80).map(p => {
    const l = b.lineas.find(l => l.productoId === p.id);
    return `<button class="producto${l && l.cantidad !== '' ? ' puesto' : ''}" data-producto="${esc(p.id)}">
      <i class="foto"${p.foto ? ` data-foto="${esc(p.foto)}"` : ''}>${esc(p.nombre.slice(0, 1))}</i>
      <b>${esc(p.nombre)}</b>
      <span>${esc(p.codigo)}${b.tipo === 'contar' || b.tipo === 'recibir' ? (p.lugar?.[E.bodega] ? ` · ${esc(p.lugar[E.bodega])}` : '') : ` · hay ${cifra(hay(p))}`}</span>
      ${l && l.cantidad !== '' ? `<strong>${cifra(l.cantidad)}</strong>` : ''}</button>`;
  }).join('') + (lista.length > 80 ? `<p class="gris">Hay ${lista.length - 80} más. Busca por nombre o código.</p>` : '')
    || '<p class="gris">No hay productos con eso.</p>';
}
function opcionesDoc() {
  const b = ui.borrador;
  const fichas = (nombre, lista, actual) => `<div class="fichas">${lista.map(([v, t]) => `<button class="ficha${v === actual ? ' elegida' : ''}" data-opcion="${nombre}" data-valor="${esc(v)}">${esc(t)}</button>`).join('')}</div>`;
  const campo = (id, titulo, valor, ejemplo, extra = '') => `<label class="campo">${titulo}<input id="o-${id}" data-escribe="${id}" value="${esc(valor)}" placeholder="${esc(ejemplo)}" maxlength="80" autocomplete="off" ${extra}></label>`;
  if (b.tipo === 'trasladar') return `<h3>¿A qué bodega va?</h3>${fichas('destino', E.bodegas.filter(x => x !== E.bodega).map(x => [x, x]), b.destino)}`;
  if (b.tipo === 'despachar') return campo('destino', '¿Para quién o a dónde?', b.destino, 'Cliente, obra, área…', 'list="clientes"') + `<datalist id="clientes">${E.clientes.map(c => `<option value="${esc(c.nombre)}">`).join('')}</datalist>`;
  if (b.tipo === 'devolucion') return fichas('sentido', [['entra', 'Me devuelven'], ['sale', 'Devuelvo']], b.sentido)
    + campo('con', b.sentido === 'entra' ? '¿Quién devuelve?' : '¿A quién se le devuelve?', b.con, 'Cliente o proveedor') + campo('motivo', 'Motivo', b.motivo, 'No lo pidió, vino mal…');
  if (b.tipo === 'danado') return `<h3>¿Qué pasó?</h3>${fichas('motivo', P.MOTIVOS_DANADO.map(m => [m, m]), b.motivo)}
    <label class="btn-linea foto-doc">${CAMARA}<span>${b.foto ? 'Cambiar la foto' : 'Tomar foto'}</span><input type="file" accept="image/*" capture="environment" data-foto-doc hidden></label>`;
  if (b.tipo === 'contar') return `<h3>Área</h3>${fichas('area', [['', 'Toda la bodega'], ...E.areas[E.bodega].map(a => [a, a])], b.area)}`;
  return '';
}
function pantallaTrabajo() {
  const b = ui.borrador, titulo = b.tipo === 'recibir' ? `Recibir · ${b.titulo}` : P.TIPOS_DOC[b.tipo][0];
  const listas = b.lineas.filter(l => l.cantidad !== '');
  const categorias = [...new Set(E.productos.map(L.categoriaDe))].sort((a, c) => a.localeCompare(c, 'es'));
  const cuenta = b.tipo === 'recibir' ? `${listas.length} de ${b.lineas.length} anotados` : `${listas.length} ${L.plural(listas.length, 'producto')} · ${unidadesDe(listas)}`;
  return `${cabecera(titulo, true)}
  <main class="trabajo">
    <section class="documento">
      <div class="opciones">${opcionesDoc()}</div>
      <ul class="lista-doc">${b.lineas.map((l, i) => {
        const p = producto(l.productoId);
        if (!p) return '';
        const falta = b.tipo === 'recibir' && l.cantidad !== '' && Number(l.cantidad) < l.esperado;
        return `<li class="${l.cantidad === '' ? 'sin' : ''}"><button data-linea="${i}"><div><b>${esc(p.nombre)}</b>
          <span>${b.tipo === 'recibir' ? `Se esperan ${esc(cantidadEn(p, l.esperado))}` : esc(p.codigo)}${l.lote ? ` · lote ${esc(l.lote)}` : ''}${l.vence ? ` · vence ${esc(l.vence)}` : ''}${l.mal ? ` · <u class="mal">${esc(l.mal)}</u>` : ''}${l.nota ? ` · ${esc(l.nota)}` : ''}${falta ? ` · <u class="ojo">faltan ${cifra(l.esperado - Number(l.cantidad))}</u>` : ''}</span></div>
          <strong>${l.cantidad === '' ? '—' : cifra(l.cantidad)}</strong></button>
          ${b.tipo === 'recibir' && l.cantidad === '' ? `<button class="todo" data-todo="${i}">Llegó todo (${cifra(l.esperado)})</button>` : ''}</li>`;
      }).join('') || `<li class="nada">${b.tipo === 'contar' ? 'Toca un producto y escribe cuántos hay.' : 'Toca un producto o escanéalo.'}</li>`}</ul>
      <div class="pie-doc">
        <p><span>${cuenta}</span></p>
        <button class="btn-linea" data-a="descartar">Descartar</button>
        <button class="btn grande" data-a="confirmar" ${listas.length ? '' : 'disabled'}>${CONFIRMAR[b.tipo]}</button>
      </div>
    </section>
    <section class="catalogo">
      <div class="buscador"><input id="buscar" type="search" value="${esc(ui.buscar)}" placeholder="Buscar por nombre o código" autocomplete="off" aria-label="Buscar producto">
        <button class="btn-linea" data-a="escanear">${CAMARA}<span>Escanear</span></button></div>
      <div class="categorias"><button class="ficha${ui.categoria ? '' : ' elegida'}" data-categoria="">Todo</button>${categorias.map(c => `<button class="ficha${c === ui.categoria ? ' elegida' : ''}" data-categoria="${esc(c)}">${esc(c)}</button>`).join('')}</div>
      <div class="tarjetas">${tarjetas()}</div>
    </section>
  </main>`;
}

/** Un toque en una tarjeta o un escaneo. En recibir y contar se pregunta la cantidad; en lo demás suma uno. */
function tocar(id, escaneado = false) {
  const b = ui.borrador, p = producto(id);
  let i = b.lineas.findIndex(l => l.productoId === id);
  if (b.tipo === 'recibir' && i < 0) return avisar(`${p.nombre} no venía en ${b.titulo}. Si llegó de más, avísale al encargado.`, true);
  const nueva = i < 0;
  if (nueva) { i = b.lineas.push({ productoId: id, cantidad: '', sistema: hay(p) }) - 1; }
  const l = b.lineas[i];
  if (b.tipo === 'recibir' || b.tipo === 'contar') {
    if (escaneado) { l.cantidad = String(Number(l.cantidad || 0) + 1); cambiarBorrador(); return avisar(`${p.nombre}: ${cifra(l.cantidad)}`); }
    return editarLinea(i, nueva);
  }
  l.cantidad = String(Number(l.cantidad || 0) + 1);
  cambiarBorrador();
  if (escaneado) avisar(`${p.nombre}: ${cifra(l.cantidad)}`);
}

/** El editor de una línea, con teclado grande: cantidad, caja o suelto, lote y vencimiento, nota, foto y quitar. */
function editarLinea(i, nueva = false) {
  const b = ui.borrador, l = b.lineas[i], p = producto(l.productoId), trae = L.trae(p);
  let porCaja = false, texto = String(l.cantidad), fresco = texto !== '';      // el primer número reemplaza lo que había
  const d = dialogo(`<h2>${esc(p.nombre)}</h2>
    <p class="gris">${b.tipo === 'recibir' ? `Se esperan ${esc(cantidadEn(p, l.esperado))}` : b.tipo === 'contar' ? 'Cuenta lo que ves en el estante' : `Hay ${esc(cantidadEn(p, hay(p)))}`}</p>
    <div class="editor">
      <div>
        ${trae ? `<div class="fichas" data-empaque><button class="ficha elegida" data-por="suelto">Suelto</button><button class="ficha" data-por="caja">Por ${esc(p.empaque.nombre)} (trae ${cifra(trae)})</button></div>` : ''}
        <output class="cantidad" aria-live="polite"></output>
        <p class="gris equivale"></p>
        <div class="teclado">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '.', 0, '⌫'].map(k => `<button type="button" data-n="${k}" aria-label="${k === '⌫' ? 'Borrar' : k === '.' ? 'Punto' : k}">${k}</button>`).join('')}</div>
      </div>
      <div class="extras">
        ${b.tipo === 'recibir' ? `<label class="campo">Lote<input data-k="lote" value="${esc(l.lote)}" maxlength="40" autocomplete="off"></label>
        <label class="campo">Vence<input data-k="vence" type="date" value="${esc(l.vence)}"></label>
        <span class="campo">¿Llegó bien?<span class="fichas">${[['', 'Bien'], ['Dañado', 'Dañado'], ['Equivocado', 'Equivocado']].map(([v, t]) => `<button type="button" class="ficha${(l.mal ?? '') === v ? ' elegida' : ''}" data-mal="${v}">${t}</button>`).join('')}</span></span>` : ''}
        <label class="campo">Nota<input data-k="nota" value="${esc(l.nota)}" maxlength="120" autocomplete="off"></label>
        ${['recibir', 'danado'].includes(b.tipo) ? `<label class="btn-linea">${CAMARA}<span class="dice-foto">${l.foto ? 'Cambiar la foto' : 'Tomar foto'}</span><input type="file" accept="image/*" capture="environment" data-foto-linea hidden></label>` : ''}
      </div>
    </div>
    <div class="pie">${b.tipo === 'recibir' ? '<button class="btn-linea" data-vaciar>Borrar cantidad</button>' : '<button class="btn-linea peligro" data-quitar>Quitar</button>'}
      <button class="btn-linea" data-cerrar>Cancelar</button><button class="btn" data-listo>Listo</button></div>`, 'ancho');
  const ver = () => {
    $('.cantidad', d).textContent = texto === '' ? '0' : texto;
    $('.equivale', d).textContent = porCaja && texto ? `${cantidadEn(p, Math.round(Number(texto) * trae * 1000) / 1000)}` : p.unidad ? `en ${L.plural(2, p.unidad)}` : '';
  };
  const enCajas = v => { if (porCaja === v) return; const n = Number(texto || 0); porCaja = v; texto = texto === '' ? '' : String(v ? (Number.isInteger(n / trae) ? n / trae : '') : n * trae); ver(); };
  d.addEventListener('click', ev => {
    const t = ev.target.closest('button');
    if (!t) return;
    if (t.dataset.n !== undefined) {
      const k = t.dataset.n;
      if (fresco && k !== '⌫') texto = '';
      fresco = false;
      texto = k === '⌫' ? texto.slice(0, -1) : k === '.' ? (texto.includes('.') ? texto : (texto || '0') + '.') : (texto === '0' ? k : texto + k).slice(0, 8);
      ver();
    } else if (t.dataset.por) {
      enCajas(t.dataset.por === 'caja');
      for (const x of t.parentNode.children) x.classList.toggle('elegida', x === t);
    } else if (t.dataset.mal !== undefined) {
      l.mal = t.dataset.mal;
      for (const x of t.parentNode.children) x.classList.toggle('elegida', x === t);
    } else if (t.hasAttribute('data-quitar')) { b.lineas.splice(i, 1); nueva = false; d.close(); cambiarBorrador(); }
    else if (t.hasAttribute('data-vaciar')) { l.cantidad = ''; d.close(); cambiarBorrador(); }
    else if (t.hasAttribute('data-listo')) {
      const n = texto === '' ? null : Math.round(Number(texto) * (porCaja ? trae : 1) * 1000) / 1000;
      const cero = b.tipo === 'contar' || b.tipo === 'recibir';
      if (n === null || Number.isNaN(n) || (!cero && !(n > 0))) return avisar('Escribe cuántos.', true);
      const pedazos = L.sinPedazos(p.unidad, n);
      if (pedazos) return avisar(pedazos, true);
      l.cantidad = String(n);
      for (const campo of d.querySelectorAll('[data-k]')) l[campo.dataset.k] = campo.value.trim();
      nueva = false;
      d.close();
      cambiarBorrador();
    }
  });
  // si se abrió para agregar un producto y se cancela, no queda una línea vacía
  d.addEventListener('close', () => { if (nueva) { b.lineas.splice(b.lineas.indexOf(l), 1); cambiarBorrador(); } });
  $('[data-foto-linea]', d)?.addEventListener('change', async ev => {
    const f = ev.target.files[0];
    if (!f) return;
    const id = 'f' + Date.now().toString(36) + G.azar(4);
    b.fotos[id] = await reducir(f);
    l.foto = id;
    $('.dice-foto', d).textContent = 'Foto lista · cambiar';
  });
  ver();
}

function escanear() {
  abrirCamara(texto => {
    const p = L.productoDeCodigo(E, texto);
    if (!p) return avisar('Ese código no es de ningún producto.', true);
    if (ui.pantalla === 'trabajo') tocar(p.id, true); else fichaProducto(p.id);
  });
}

// ---------- 5. confirmar y autorizar ----------
function documentoDe(b) {
  const doc = { tipo: b.tipo, persona: ui.yo, nota: b.nota, motivo: b.motivo, lineas: b.lineas.filter(l => l.cantidad !== '').map(({ esperado, ...l }) => ({ ...l })) };
  if (b.tipo === 'recibir') doc.origen = b.origen;
  if (b.tipo === 'despachar' || b.tipo === 'trasladar') doc.destino = b.destino.trim();
  if (b.tipo === 'devolucion') Object.assign(doc, { sentido: b.sentido, con: b.con.trim() });
  if (b.tipo === 'contar') doc.area = b.area;
  if (b.foto) doc.fotos = [b.foto];
  return doc;
}

/** Pide el PIN de alguien que sí pueda. Resuelve con su id, o '' si se cancela. */
function autorizar(porque, permisos) {
  const quienes = G.gentePos(E, E.bodega).filter(e => e.id !== ui.yo && permisos.every(p => G.puedePos(E, e, p)));
  return new Promise(ok => {
    let elegido = quienes.length === 1 ? quienes[0].id : '', pin = '', hecho = '';
    const d = dialogo(`<h2>Hace falta autorización</h2><p>${porque}</p>
      ${quienes.length ? `<div class="fichas">${quienes.map(e => `<button class="ficha${e.id === elegido ? ' elegida' : ''}" data-autoriza="${e.id}">${esc(e.nombre)}${D.DEMO && PINES_DEMO[e.nombre] ? ` · ${PINES_DEMO[e.nombre]}` : ''}</button>`).join('')}</div>
      ${puntos(0)}<p class="mal" role="alert"></p>${teclas('clave')}` : '<p class="mal">Nadie de esta bodega tiene ese permiso. Se cambia en el panel, en Equipo.</p>'}
      <div class="pie"><button class="btn-linea" data-cerrar>Cancelar</button></div>`);
    d.addEventListener('click', ev => {
      const t = ev.target.closest('button');
      if (!t) return;
      if (t.dataset.autoriza) { elegido = t.dataset.autoriza; pin = ''; for (const x of t.parentNode.children) x.classList.toggle('elegida', x === t); }
      else if (t.dataset.clave !== undefined) {
        if (!elegido) return void ($('.mal', d).textContent = 'Primero toca quién autoriza.');
        const k = t.dataset.clave;
        pin = k === 'C' ? '' : k === '⌫' ? pin.slice(0, -1) : (pin + k).slice(0, G.LARGO_PIN);
        $('.mal', d).textContent = '';
        if (pin.length === G.LARGO_PIN) {
          const no = probarPin(E.empleados.find(e => e.id === elegido), pin);
          pin = '';
          if (no) $('.mal', d).textContent = no;
          else { hecho = elegido; d.close(); }
        }
      } else return;
      d.querySelectorAll('.puntos i').forEach((x, i) => x.classList.toggle('lleno', i < pin.length));
    });
    d.addEventListener('close', () => ok(hecho));
  });
}

/** Confirma un documento pidiendo autorización si hace falta. Devuelve el documento, o null. */
async function enviar(doc, fotos = {}) {
  const ahora = D.actual(), yo = ahora.empleados.find(e => e.id === doc.persona);
  const completo = { ...doc, bodega: ahora.bodega };
  const faltan = P.permisosQueFaltan(ahora, completo, yo, D.hoy());
  if (faltan.length) {
    const sin = P.faltantes(ahora, completo, D.hoy());
    const porque = [
      ...sin.map(x => `No alcanza <b>${esc(x.nombre)}</b>: ${esc(x.detalle)} y van a salir ${cifra(x.pide)}.`),
      faltan.some(f => f !== 'sinExistencia') ? `${esc(yo.nombre.split(' ')[0])} no tiene permiso para esto.` : '',
    ].filter(Boolean).join('<br>');
    completo.autorizo = await autorizar(porque, faltan);
    if (!completo.autorizo) return null;
  }
  const r = await D.confirmar(completo, fotos);
  if (r.error) { avisar(r.error, true); return null; }
  return r.doc;
}

async function confirmar(boton) {
  const b = ui.borrador, doc = documentoDe(b);
  if (b.tipo === 'trasladar' && !doc.destino) return avisar('Elige a qué bodega va.', true);
  if (b.tipo === 'despachar' && !doc.destino) return avisar('Escribe a quién o a dónde va.', true);
  if (b.tipo === 'devolucion' && !doc.con) return avisar(b.sentido === 'entra' ? 'Escribe quién devuelve.' : 'Escribe a quién se le devuelve.', true);
  if ((b.tipo === 'devolucion' || b.tipo === 'danado') && !doc.motivo.trim()) return avisar(b.tipo === 'danado' ? 'Elige qué pasó.' : 'Escribe el motivo.', true);
  if (b.tipo === 'danado' && b.motivo !== 'Vencido' && !b.foto && !b.lineas.some(l => l.foto)) return avisar('Toma una foto de lo dañado.', true);
  if (b.tipo === 'recibir') {
    const cortas = b.lineas.filter(l => Number(l.cantidad || 0) < l.esperado);
    if (cortas.length && !await preguntar('Llegó incompleto', `${cortas.map(l => `${esc(producto(l.productoId).nombre)}: faltan ${cifra(l.esperado - Number(l.cantidad || 0))}`).join('<br>')}<br><br>Lo que falta queda pendiente.`, 'Confirmar así')) return;
  }
  boton.disabled = true;
  const hecho = await enviar(doc, b.fotos).finally(() => { boton.disabled = false; });
  if (!hecho) return;
  D.guardarBorrador(null);
  Object.assign(ui, { borrador: null, pantalla: 'inicio', pestana: 'hechas' });
  pintar();
  if (hecho.tipo === 'contar') return verDocumento(hecho.id, 'Conteo guardado');
  avisar(`Listo: se guardó ${NOMBRE_DE[hecho.tipo]}${S.enLinea ? '' : '. Se sube cuando vuelva el internet'}.`);
}

// ---------- documentos, consulta, avisos ----------
function verDocumento(id, titulo = '') {
  E = D.actual();
  const d = E.documentos.find(d => d.id === id);
  if (!d) return;
  const fila = l => {
    const n = d.tipo === 'contar' ? `<span class="gris">había ${cifra(l.sistema)}</span> <strong>${cifra(l.cantidad)}</strong> <u class="${l.diferencia ? 'mal' : 'bien'}">${l.diferencia ? (l.diferencia > 0 ? '+' : '') + cifra(l.diferencia) : 'cuadra'}</u>`
      : `<strong>${cifra(l.cantidad)}</strong>${l.antes !== undefined ? ` <span class="gris">${cifra(l.antes)} → ${cifra(l.despues)}</span>` : ''}`;
    return `<li><div><b>${esc(l.nombre)}</b><span>${[l.esperado > l.cantidad ? `faltaron ${cifra(l.esperado - l.cantidad)}` : '', l.mal, l.lote && `lote ${l.lote}`, l.vence && `vence ${l.vence}`, l.nota].filter(Boolean).map(esc).join(' · ')}</span></div><em>${n}</em></li>`;
  };
  const dd = dialogo(`<h2>${esc(titulo || `${P.TIPOS_DOC[d.tipo][0]} ${d.numero}`)}</h2>
    <p class="gris">${esc(d.quien)} · ${esc(corta(d.hora))}${d.autorizo && d.autorizo !== d.persona ? ` · autorizó ${esc(d.autorizoNombre)}` : ''}${d.destino ? ` · a ${esc(d.destino)}` : ''}${d.con ? ` · ${esc(d.con)}` : ''}${d.origen ? ` · ${esc(d.origen.titulo)}` : ''}${d.motivo ? ` · ${esc(d.motivo)}` : ''}${d.area ? ` · ${esc(d.area)}` : ''}</p>
    ${d.estado === 'anulado' ? `<p class="mal">Anulado por ${esc(d.anulado.quien)}: ${esc(d.anulado.motivo)}</p>` : ''}
    ${d.error ? `<p class="mal">No entró: ${esc(d.error)}</p>` : ''}${d.revisar ? `<p class="ojo">Por revisar: ${esc(d.revisar)}</p>` : ''}
    ${d.lineas.length ? `<ul class="lista">${d.lineas.map(fila).join('')}</ul>` : ''}${d.nota ? `<p>${esc(d.nota)}</p>` : ''}
    <div class="pie">${P.sePuedeAnular(d) ? '<button class="btn-linea peligro" data-anular>Anular</button>' : ''}<button class="btn" data-cerrar>Cerrar</button></div>`, 'ancho');
  $('[data-anular]', dd)?.addEventListener('click', () => { dd.close(); anular(d); });
}
function anular(d) {
  const dd = dialogo(`<form><h2>Anular ${esc(P.TIPOS_DOC[d.tipo][0].toLowerCase())} ${esc(d.numero)}</h2>
    <p>Se deshacen sus movimientos. El documento queda guardado como anulado.</p>
    <label class="campo">Motivo<input name="motivo" required maxlength="80" autocomplete="off"></label>
    <div class="pie"><button type="button" class="btn-linea" data-cerrar>Volver</button><button class="btn">Anular</button></div></form>`);
  $('form', dd).addEventListener('submit', async ev => {
    ev.preventDefault();
    const motivo = ev.target.motivo.value.trim();
    if (!motivo) return;
    dd.close();
    if (await enviar({ tipo: 'anular', persona: ui.yo, ref: d.id, motivo })) { avisar('Anulado.'); pintar(); }
  });
}

function buscarProducto() {
  const d = dialogo(`<h2>Buscar producto</h2>
    <div class="buscador"><input type="search" placeholder="Nombre o código" autocomplete="off" aria-label="Buscar producto"><button class="btn-linea" data-escanear>${CAMARA}<span>Escanear</span></button></div>
    <ul class="lista resultados"></ul><div class="pie"><button class="btn-linea" data-cerrar>Cerrar</button></div>`, 'ancho');
  const campo = $('input', d), lista = $('.resultados', d);
  const ver = () => {
    const t = L.sinTildes(campo.value);
    lista.innerHTML = E.productos.filter(p => !t || L.sinTildes(`${p.nombre} ${p.codigo} ${L.categoriaDe(p)}`).includes(t)).slice(0, 30)
      .map(p => `<li><button data-ficha="${esc(p.id)}"><div><b>${esc(p.nombre)}</b><span>${esc(p.codigo)}${p.lugar?.[E.bodega] ? ` · ${esc(p.lugar[E.bodega])}` : ''}</span></div><em><strong>${cifra(hay(p))}</strong></em></button></li>`).join('') || '<li class="nada">No hay productos con eso.</li>';
  };
  campo.addEventListener('input', ver);
  $('[data-escanear]', d).onclick = () => { d.close(); escanear(); };
  d.addEventListener('click', ev => { const t = ev.target.closest('[data-ficha]'); if (t) { d.close(); fichaProducto(t.dataset.ficha); } });
  ver();
}
/** La última vez que llegó a esta bodega, según lo recibido en las tablets. */
function ultimaLlegada(id) {
  const d = E.documentos.findLast(d => d.tipo === 'recibir' && d.estado === 'hecho' && d.lineas.some(l => l.productoId === id));
  return d ? `${d.hora.fecha.split('-').reverse().join('/')}${d.origen?.titulo ? ` · ${d.origen.titulo}` : ''}` : '';
}

function fichaProducto(id) {
  const p = producto(id), b = E.bodega;
  const proveedor = E.proveedores.find(v => v.id === p.proveedorId)?.nombre;
  const libre = L.disponible(E, p, b);
  const lotes = L.lotesDe(p, b).map(l => `${l.lote || 'Sin número'}: ${cifra(l.cantidad)}${l.vence ? `, vence ${l.vence.split('-').reverse().join('/')}` : ''}`);
  const datos = [
    ['Proveedor', proveedor], [`Lugar en ${b}`, p.lugar?.[b]], ['Disponible aquí', libre < hay(p) && cantidadEn(p, libre)],
    ['Última llegada', ultimaLlegada(id)], ['Viene por', p.empaque?.trae && `${p.empaque.nombre} de ${cifra(p.empaque.trae)}`],
    ['Avisar cuando queden', p.minimo > 0 && cantidadEn(p, p.minimo)], ['Lotes', lotes.join(' · ')], ...Object.entries(p.campos ?? {}).filter(([c]) => c !== 'Categoría'),
  ].filter(([, v]) => v);
  const d = dialogo(`<h2>${esc(p.nombre)}</h2><p class="gris">${esc(p.codigo)} · ${esc(L.categoriaDe(p))}</p>
    <ul class="lista">${E.bodegas.map(x => `<li><div><b>${esc(x)}</b><span>${esc(p.lugar?.[x] ?? '')}</span></div><em><strong>${cifra(p.stock[x] || 0)}</strong></em></li>`).join('')}</ul>
    <dl class="datos">${datos.map(([t, v]) => `<div><dt>${esc(t)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    <div class="pie"><button class="btn-linea" data-qr>Imprimir QR</button><button class="btn-linea" data-ajustar>Ajustar lo de ${esc(b)}</button><button class="btn" data-cerrar>Cerrar</button></div>`, 'ancho');
  $('[data-ajustar]', d).onclick = () => { d.close(); ajustar(p); };
  $('[data-qr]', d).onclick = () => { d.close(); pedirEtiqueta(p); };
}
/** Tamaño y copias; la tablet recuerda el último tamaño, que es el del rollo que tenga puesto. */
function pedirEtiqueta(p) {
  const guardado = localStorage.getItem('enlaza-pos-etiqueta');
  let tamano = TAMANOS.some(([v]) => v === guardado) ? guardado : TAMANOS[0][0];
  const d = dialogo(`<form><h2>Imprimir QR</h2>${etiqueta(p)}
    <h3>Tamaño de la etiqueta</h3>
    <div class="fichas">${TAMANOS.map(([v, t]) => `<button type="button" class="ficha${v === tamano ? ' elegida' : ''}" data-tamano="${v}">${t}</button>`).join('')}</div>
    <label class="campo">Cuántas<input name="copias" inputmode="numeric" autocomplete="off" maxlength="2" value="1"></label>
    <div class="pie"><button type="button" class="btn-linea" data-cerrar>Volver</button><button class="btn">Imprimir</button></div></form>`);
  d.addEventListener('click', ev => {
    const t = ev.target.closest('[data-tamano]');
    if (!t) return;
    tamano = t.dataset.tamano;
    for (const x of d.querySelectorAll('[data-tamano]')) x.classList.toggle('elegida', x === t);
  });
  $('form', d).addEventListener('submit', ev => {
    ev.preventDefault();
    const n = Math.round(Number(ev.target.copias.value) || 0);
    if (n < 1 || n > 50) return avisar('Pon entre 1 y 50 etiquetas.', true);
    localStorage.setItem('enlaza-pos-etiqueta', tamano);
    d.close();
    setTimeout(() => imprimirQr(p, tamano, n), 50);   // primero se cierra la ventana
  });
}
/** «¿Agregar, quitar o dejar en…?» y el resultado antes de guardar. */
function ajustar(p) {
  let modo = '';
  const antes = hay(p);
  const d = dialogo(`<form><h2>Ajustar ${esc(p.nombre)}</h2><p class="gris">Hay ${esc(cantidadEn(p, antes))} en ${esc(E.bodega)}.</p>
    <h3>¿Qué quieres hacer?</h3>
    <div class="fichas">${P.MODOS_AJUSTE.map(([v, t]) => `<button type="button" class="ficha" data-modo="${v}">${t}…</button>`).join('')}</div>
    <label class="campo">Cantidad<input name="n" inputmode="decimal" autocomplete="off" maxlength="8"></label>
    <p class="resultado" aria-live="polite">Elige qué hacer y escribe la cantidad.</p>
    <label class="campo">Motivo<input name="motivo" maxlength="80" autocomplete="off" placeholder="Se rompió, estaba mal contado…"></label>
    <div class="pie"><button type="button" class="btn-linea" data-cerrar>Volver</button><button class="btn">Guardar</button></div></form>`);
  const f = $('form', d);
  const ver = () => {
    const n = L.numero(f.n.value);
    const queda = modo === 'agregar' ? antes + n : modo === 'quitar' ? antes - n : n;
    $('.resultado', d).innerHTML = !modo || n === null || n < 0 ? 'Elige qué hacer y escribe la cantidad.' : `Hay <b>${cifra(antes)}</b> → quedarán <b>${cifra(Math.round(queda * 1000) / 1000)}</b>`;
  };
  d.addEventListener('click', ev => {
    const t = ev.target.closest('[data-modo]');
    if (!t) return;
    modo = t.dataset.modo;
    for (const x of t.parentNode.children) x.classList.toggle('elegida', x === t);
    ver();
  });
  f.addEventListener('input', ver);
  f.addEventListener('submit', async ev => {
    ev.preventDefault();
    const n = L.numero(f.n.value), motivo = f.motivo.value.trim();
    if (!modo) return avisar('Elige si vas a agregar, quitar o dejar en una cantidad.', true);
    if (n === null || n < 0) return avisar('Escribe la cantidad.', true);
    if (!motivo) return avisar('Escribe el motivo.', true);
    d.close();
    if (await enviar({ tipo: 'ajustar', persona: ui.yo, modo, motivo, lineas: [{ productoId: p.id, cantidad: String(n), sistema: antes }] })) { avisar('Ajuste guardado.'); pintar(); }
  });
}
function avisarEncargado() {
  const d = dialogo(`<form><h2>Avisar al encargado</h2>
    <label class="campo">Producto (si aplica)<select name="producto"><option value="">—</option>${E.productos.map(p => `<option value="${esc(p.id)}">${esc(p.nombre)}</option>`).join('')}</select></label>
    <label class="campo">¿Qué pasa?<textarea name="nota" rows="3" maxlength="300" required placeholder="Se está acabando, hay que pedir, llegó algo sin aviso…"></textarea></label>
    <div class="pie"><button type="button" class="btn-linea" data-cerrar>Volver</button><button class="btn">Enviar aviso</button></div></form>`);
  $('form', d).addEventListener('submit', async ev => {
    ev.preventDefault();
    const nota = ev.target.nota.value.trim(), productoId = ev.target.producto.value;
    if (!nota) return;
    d.close();
    if (await enviar({ tipo: 'aviso', persona: ui.yo, nota, productoId })) { avisar('El encargado lo verá en el panel.'); pintar(); }
  });
}

// ---------- 6. cierre de turno ----------
function pantallaCierre() {
  const r = P.resumenTurno(E, E.bodega);
  const porTipo = Object.entries(r.hechas.reduce((a, d) => ({ ...a, [d.tipo]: (a[d.tipo] ?? 0) + 1 }), {}));
  const conteos = r.hechas.filter(d => d.tipo === 'contar').flatMap(d => d.lineas.filter(l => l.diferencia));
  return `${cabecera('Cierre de turno', true)}
  <main class="cuerpo cierre">
    <section class="tarjeta"><h2>Lo hecho <i>${r.hechas.length}</i></h2>
      <ul class="lista">${porTipo.map(([t, n]) => `<li><div><b>${esc(P.TIPOS_DOC[t][0])}</b></div><em><strong>${n}</strong></em></li>`).join('') || '<li class="nada">Nada desde el último cierre.</li>'}</ul></section>
    <section class="tarjeta"><h2>Pendiente <i>${r.pendientes.length}</i></h2>
      <ul class="lista">${r.pendientes.map(x => `<li><div><b>${esc(tituloDe(x))}</b><span>${x.lineas.map(l => `${esc(producto(l.productoId)?.nombre)} (${cifra(l.cantidad)})`).join(', ')}</span></div></li>`).join('') || '<li class="nada">No queda nada por recibir.</li>'}</ul></section>
    <section class="tarjeta"><h2>Diferencias <i>${r.diferencias}</i></h2>
      <ul class="lista">${conteos.map(l => `<li><div><b>${esc(l.nombre)}</b><span>había ${cifra(l.sistema)}, se contaron ${cifra(l.cantidad)}</span></div><em><u class="mal">${l.diferencia > 0 ? '+' : ''}${cifra(l.diferencia)}</u></em></li>`).join('') || '<li class="nada">Todo lo contado cuadró.</li>'}</ul></section>
    <form class="tarjeta nota" data-f="cerrar"><label class="campo">Nota para quien sigue<textarea id="nota-cierre" name="nota" rows="3" maxlength="300"></textarea></label>
      <button class="btn grande">Cerrar turno</button></form>
  </main>`;
}

// ---------- toques y formularios ----------
const ACCIONES = {
  cambiar: salir,
  atras: () => { ui.pantalla = 'inicio'; ui.borrador = null; pintar(); },
  tema: () => dialogo(`<h2>Apariencia</h2><div class="temas" role="radiogroup" data-temas>${window.temasHTML()}</div><div class="pie"><button class="btn" data-cerrar>Listo</button></div>`),
  descartar: async () => {
    if (ui.borrador.lineas.some(l => l.cantidad !== '') && !await preguntar('¿Descartar?', 'Lo anotado se pierde. La existencia no cambia.', 'Descartar')) return;
    D.guardarBorrador(null); ACCIONES.atras();
  },
  confirmar,
  escanear,
  buscar: buscarProducto,
  avisar: avisarEncargado,
  cierre: () => { ui.pantalla = 'cierre'; pintar(); },
  visto: () => D.olvidarRechazados().then(pintar),
  reintentar: () => D.sincronizar(),
  revincular: async () => {
    Object.assign(ui, { revinculando: true, aviso: '', yo: '', encargado: D.DEMO ? await encargadoDemo() : null });
    pintar();
  },
};

app.addEventListener('click', ev => {
  const t = ev.target.closest('button');
  if (!t || t.disabled) return;
  const d = t.dataset;
  if (d.persona) { Object.assign(ui, { quien: d.persona, pin: '', aviso: '' }); pintar(); }
  else if (d.tecla !== undefined) tecla(d.tecla);
  else if (d.a) ACCIONES[d.a](t);
  else if (d.tarea) empezar(d.tarea);
  else if (d.recibir) { const [clase, ...id] = d.recibir.split('|'); empezar('recibir', { clase, id: id.join('|') }); }
  else if (d.pestana) { ui.pestana = d.pestana; pintar(); }
  else if (d.doc) verDocumento(d.doc);
  else if (d.producto) tocar(d.producto);
  else if (d.linea !== undefined) editarLinea(Number(d.linea));
  else if (d.todo !== undefined) { const l = ui.borrador.lineas[d.todo]; l.cantidad = String(l.esperado); cambiarBorrador(); }
  else if (d.opcion) { ui.borrador[d.opcion] = d.valor; cambiarBorrador(); }
  else if (d.categoria !== undefined) { ui.categoria = d.categoria; pintar(); }
});
app.addEventListener('input', ev => {
  const t = ev.target;
  if (t.id === 'buscar') { ui.buscar = t.value; $('.tarjetas').innerHTML = tarjetas(); ponerFotos($('.tarjetas')); }
  else if (t.dataset.escribe) { ui.borrador[t.dataset.escribe] = t.value; D.guardarBorrador(ui.borrador); }
});
app.addEventListener('change', async ev => {
  const f = ev.target.matches('[data-foto-doc]') && ev.target.files[0];
  if (!f) return;
  const id = 'f' + Date.now().toString(36) + G.azar(4);
  ui.borrador.fotos[id] = await reducir(f);
  ui.borrador.foto = id;
  cambiarBorrador();
});
app.addEventListener('keydown', ev => {
  // un lector de código de barras «escribe» el código y da Enter
  if (ev.key !== 'Enter' || ev.target.id !== 'buscar') return;
  const p = L.productoDeCodigo(E, ev.target.value);
  if (!p) return;
  ev.preventDefault();
  ui.buscar = '';
  ev.target.value = '';
  tocar(p.id, true);
});
document.addEventListener('keydown', ev => {
  if (!ui.yo && S.conexion && !document.querySelector('dialog[open]') && (/^\d$/.test(ev.key) || ev.key === 'Backspace')) tecla(ev.key === 'Backspace' ? '⌫' : ev.key);
});

app.addEventListener('submit', async ev => {
  ev.preventDefault();
  const f = ev.target, tipo = f.dataset.f, boton = $('button.grande', f);
  if (tipo === 'cerrar') {
    boton.disabled = true;
    const hecho = await enviar({ tipo: 'cierre', persona: ui.yo, nota: f.nota.value.trim() }).finally(() => { boton.disabled = false; });
    if (hecho) { avisar('Turno cerrado.'); salir(); }
    return;
  }
  boton.disabled = true;
  try {
    if (tipo === 'encargado') {
      const r = await D.entrarEncargado(f.correo.value.trim(), f.clave.value);
      ui.aviso = r.error ?? '';
      ui.encargado = r.error ? null : r;
    } else {
      const no = await ui.encargado.conectar(f.bodega.value, f.nombre.value.trim());
      ui.aviso = no;
      if (!no) Object.assign(ui, { encargado: null, revinculando: false });
    }
  } catch (_) { ui.aviso = 'No hay conexión con el servidor.'; }
  pintar();
});

// ---------- arrancar ----------
/** En la demostración no hay cuenta que pedir: solo se elige la bodega. */
const encargadoDemo = async () => ({ bodegas: await D.bodegasDemo(), conectar: (b, n) => D.vincularDemo(b, n).then(() => '') });
async function arrancar() {
  await D.cargar();
  if (D.DEMO && !S.conexion) ui.encargado = await encargadoDemo();
  S.alCambiar = () => {
    // mientras alguien escribe no se le mueve la pantalla
    if (document.activeElement?.matches('input, textarea, select')) { if (ui.pantalla !== 'trabajo') return; }
    pintar();
  };
  pintar();
  if (S.conexion) D.sincronizar();
  setInterval(() => { if (!document.hidden) D.sincronizar(); }, 8000);
  addEventListener('online', () => D.sincronizar());
  addEventListener('offline', () => { S.enLinea = false; S.alCambiar(); });
  addEventListener('visibilitychange', () => { if (!document.hidden) D.sincronizar(); });
  if (D.DEMO && globalThis.BroadcastChannel) new BroadcastChannel('enlaza-inventario').onmessage = () => D.sincronizar();
  if (!D.DEMO && 'serviceWorker' in navigator) {
    await navigator.serviceWorker.register('sw.js').catch(() => {});
    await navigator.serviceWorker.ready;
    const usados = performance.getEntriesByType('resource').map(r => r.name).filter(u => !u.includes('/api/') && u.startsWith(location.origin));
    const lector = new URL('../../vendor/zxing/index.min.js?v=0.23.0', import.meta.url).href;
    (await caches.open('enlaza-pos-1')).addAll([...new Set([location.href, ...usados, lector])]).catch(() => {});
  }
}
arrancar();
