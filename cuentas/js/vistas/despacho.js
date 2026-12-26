// El despacho: la cartera de clientes del contador, lo que espera en cada uno y los cierres por mes.
// Es un espacio aparte del negocio abierto: desde aquí se entra a un cliente, directo a lo que falta.
import * as db from '../datos.js?v=8bae4abc';
import { I } from '../iconos.js?v=0392ac11';
import { verPorConciliar } from './banco.js?v=8bd8e8bf';
import { $, $$, cambiarDeNegocio, V, aviso, campo, dialogo, dinero, esc, fechaCorta, fijar, hoyMes, mesSolo, moverMes, nombreMes, plural, quitarFiltros, render, rutaActual } from './comun.js?v=c2863957';

let cargado = false, lista = null, falla = false;
let buscar = '', porEstado = '', porMes = '', tipoTarea = '';
const seccion = () => ['pendientes', 'cierres'].includes(location.hash.split('/')[2]) ? location.hash.split('/')[2] : 'cartera';
const mesPasado = () => moverMes(hoyMes(), -1);
/** Meses terminados que faltan por cerrar (null: nunca ha cerrado). */
const atraso = c => { if (!c.ultimo_cierre) return null; let k = 0, m = c.ultimo_cierre; while (m < mesPasado() && k < 36) { m = moverMes(m, 1); k++; } return k; };
const ESTADOS = { alta: ['Atención alta', 'cu-est--alta', 'Tiene pagos vencidos o dos meses o más sin cerrar'], revisar: ['Por revisar', 'cu-est--revisar', 'Tiene algo pendiente'], dia: ['Al día', 'cu-est--dia', 'Cerrado el mes pasado y sin pendientes'] };
const estado = c => { const a = atraso(c); return c.por_pagar_vencido > 0 || (a ?? 0) >= 2 ? 'alta' : a !== 0 || c.por_revisar || c.sin_cuadrar ? 'revisar' : 'dia'; };
/** Lo que espera en un cliente, con a dónde lleva cada cosa. */
function tareas(c) {
  const T = [], a = atraso(c);
  if (c.por_pagar_vencido > 0) T.push({ k: 'pagos', ic: 'alerta', urgente: true, txt: `${dinero(c.por_pagar_vencido)} vencido a proveedores`, corto: `${dinero(c.por_pagar_vencido)} vencido`, boton: 'Ver pagos', ruta: 'proveedores' });
  if (a === null) T.push({ k: 'cierres', ic: 'calendario', urgente: false, txt: 'Todavía no ha cerrado ningún mes', corto: 'sin cierres', boton: 'Ver cierre', ruta: 'cierre', mes: mesPasado() });
  else if (a) T.push({ k: 'cierres', ic: 'calendario', urgente: a >= 2, txt: plural(a, 'mes sin cerrar', 'meses sin cerrar'), corto: `${a} sin cerrar`, boton: a > 1 ? 'Ver meses pendientes' : 'Cerrar el mes', ruta: 'cierre', mes: moverMes(c.ultimo_cierre, 1) });
  if (c.por_revisar) T.push({ k: 'docs', ic: 'recibo', urgente: false, txt: plural(c.por_revisar, 'documento por revisar', 'documentos por revisar'), corto: plural(c.por_revisar, 'doc', 'docs'), boton: 'Revisar', ruta: 'bandeja' });
  if (c.sin_cuadrar) T.push({ k: 'banco', ic: 'banco', urgente: false, txt: plural(c.sin_cuadrar, 'movimiento por conciliar', 'movimientos por conciliar'), corto: `${c.sin_cuadrar} banco`, boton: 'Conciliar', ruta: 'banco' });
  return T;
}
const orden = L => { const peso = c => ({ alta: 2, revisar: 1, dia: 0 })[estado(c)] * 1000 + (atraso(c) ?? 1) * 100 + c.por_revisar + c.sin_cuadrar; return [...L].sort((x, y) => peso(y) - peso(x)); };
const abrir = (c, clase, texto, extra = '') => `<button type="button" class="${clase}" data-abrir-negocio="${esc(c.id)}"${extra}>${texto}</button>`;
const irA = (c, t) => `data-ruta="${t.ruta}"${t.mes ? ` data-mes-abrir="${t.mes}"` : ''}`;
const punto = e => `<i class="cu-punto ${ESTADOS[e][1]}" aria-hidden="true"></i>`;

/** El menú de la cartera (app.js lo pone en la barra mientras se está en el despacho). */
export function menuDespacho(N) {
  const n = lista ? lista.reduce((s, c) => s + tareas(c).length, 0) : 0, aqui = seccion();
  const enlace = (id, t, ic, extra = '') => `<a href="#/despacho${id === 'cartera' ? '' : `/${id}`}" class="${aqui === id ? 'activo' : ''}"${aqui === id ? ' aria-current="page"' : ''}>${I[ic]}<span>${t}</span>${extra}</a>`;
  return `<div class="lado__bloque" role="group" aria-label="Despacho">${enlace('cartera', 'Cartera', 'usuario')}${enlace('pendientes', 'Pendientes', 'check', n ? `<b title="${plural(n, 'tarea', 'tareas')}">${n}</b>` : '')}${enlace('cierres', 'Cierres', 'hoja')}</div>
    <div class="lado__bloque" role="group" aria-label="Abierto ahora"><span class="lado__caption">Abierto ahora</span><a href="#/resumen">${I.tienda}<span>${esc(N.nombre)}</span></a></div>`;
}

const cab = (titulo, ayuda, extra = '') => `<div class="cab-vista"><div><small class="cu-kicker">Despacho contable</small><h1>${titulo}</h1><p>${ayuda}</p></div><div class="cu-cab">${extra}</div></div>`;
function cartera(L) {
  const suma = k => L.reduce((s, c) => s + c[k], 0), atrasados = L.filter(c => atraso(c) !== 0).length;
  const cifra = (t, v, tipo) => tipo ? `<button type="button" class="cu-cifra cu-cifra--mini" data-ver-pendientes="${tipo}"><small>${t}</small><b>${v}</b></button>` : `<article class="cu-cifra cu-cifra--mini"><small>${t}</small><b>${v}</b></article>`;
  const meses = [1, 2, 3].map(k => moverMes(hoyMes(), -k));
  const opciones = (sel, L2) => L2.map(([v, t]) => `<option value="${v}"${sel === v ? ' selected' : ''}>${t}</option>`).join('');
  const fila = c => { const e = estado(c), T = tareas(c);
    return `<li class="cu-cli" data-nombre="${esc(c.nombre.toLowerCase())}" data-estado="${e}" data-cierre="${c.ultimo_cierre ?? ''}">
      <div class="cu-cli__quien">${punto(e)}<b>${esc(c.nombre)}</b>${c.rol === 'dueno' ? '<small>tuyo</small>' : ''}</div>
      <span class="cu-est ${ESTADOS[e][1]}" title="${ESTADOS[e][2]}">${ESTADOS[e][0]}</span>
      <div class="cu-cli__pend">${T.length ? T.map(t => abrir(c, `cu-etiqueta${t.urgente ? ' cu-etiqueta--urgente' : ''}`, `${I[t.ic]}<span>${t.corto}</span>`, ` ${irA(c, t)} title="${t.boton}: ${t.txt}" aria-label="${esc(c.nombre)}: ${t.boton.toLowerCase()}, ${t.txt}"`)).join('') : '<span class="tenue">Nada pendiente</span>'}</div>
      <div class="cu-cli__cierre"><small>Último cierre</small><span>${c.ultimo_cierre ? `${esc(mesSolo(c.ultimo_cierre))}${c.ultimo_cierre.slice(0, 4) === hoyMes().slice(0, 4) ? '' : ` ${c.ultimo_cierre.slice(0, 4)}`}` : 'Ninguno'}</span></div>
      <div class="cu-cli__abrir"><button type="button" class="cu-cli__ver" data-detalle aria-expanded="false">Detalle</button>${abrir(c, 'btn btn--mini btn--tinta', `Abrir ${I.flecha}`)}</div>
      <dl class="cu-cli__mas" hidden><div><dt>Ventas de ${esc(mesSolo(hoyMes()))}</dt><dd>${dinero(c.ventas_mes)}</dd></div><div><dt>Gastos de ${esc(mesSolo(hoyMes()))}</dt><dd>${dinero(c.gastos_mes)}</dd></div><div><dt>Último registro</dt><dd>${c.ultimo_registro ? fechaCorta(c.ultimo_registro) : '—'}</dd></div></dl></li>`; };
  return cab('Cartera de clientes', 'La contabilidad de todos tus negocios. Primero los que más te necesitan.', `<button type="button" class="btn btn--tinta" id="anadir-cliente">${I.mas} Añadir cliente</button>`)
    + `<div class="cu-cartera-cifras">${cifra('Clientes', L.length)}${cifra('Documentos por revisar', suma('por_revisar'), 'docs')}${cifra('Con meses sin cerrar', atrasados, 'cierres')}${cifra('Movimientos por conciliar', suma('sin_cuadrar'), 'banco')}</div>`
    + `<div class="cu-busca cu-cartera-filtros"><input type="search" id="buscar-cliente" placeholder="Buscar negocio…" aria-label="Buscar negocio" value="${esc(buscar)}">
      <select class="cu-filtro-lista" id="estado-cliente" aria-label="Estado">${opciones(porEstado, [['', 'Estado: todos'], ['alta', 'Atención alta'], ['revisar', 'Por revisar'], ['dia', 'Al día']])}</select>
      <select class="cu-filtro-lista" id="mes-cliente" aria-label="Período">${opciones(porMes, [['', 'Período: todos'], ...meses.map(m => [m, `Falta cerrar ${nombreMes(m).toLowerCase()}`])])}</select></div>
    <div class="caja cu-cartera"><div class="cu-cli cu-cli--cab" aria-hidden="true"><span>Cliente</span><span>Estado</span><span>Pendientes</span><span>Último cierre</span><span></span></div><ul>${orden(L).map(fila).join('')}</ul><p class="vacio" id="sin-clientes" hidden>Ningún negocio coincide con esos filtros.</p></div>`;
}
function pendientes(L) {
  const T = orden(L).flatMap(c => tareas(c).map(t => ({ ...t, c })));
  const tipos = [['', 'Todo'], ['docs', 'Documentos'], ['banco', 'Banco'], ['cierres', 'Cierres'], ['pagos', 'Pagos vencidos']];
  const ver = T.filter(t => !tipoTarea || t.k === tipoTarea);
  const fila = t => `<li><span class="cu-punto ${t.urgente ? 'cu-est--alta' : 'cu-est--revisar'}" aria-hidden="true"></span><span class="cu-pend__que"><b>${esc(t.c.nombre)}</b><span>${t.txt}</span></span>${abrir(t.c, 'btn btn--mini btn--suave', t.boton, ` ${irA(t.c, t)} aria-label="${t.boton}: ${esc(t.c.nombre)}"`)}</li>`;
  const suma = k => L.reduce((s, c) => s + c[k], 0);
  const nota = `<p class="nota cu-pend__nota">Los números de las pestañas cuentan <b>tareas</b>, una por cliente y asunto, no documentos ni movimientos. Ahora las ${plural(T.length, 'tarea', 'tareas')} reúnen ${plural(suma('por_revisar'), 'documento', 'documentos')} y ${plural(suma('sin_cuadrar'), 'movimiento', 'movimientos')}.</p>`;
  const grupo = (titulo, G) => G.length ? `<section class="caja cu-caja cu-pendientes"><h3>${titulo} <span class="pill pill--info">${G.length}</span></h3><ul>${G.map(fila).join('')}</ul></section>` : '';
  return cab('Pendientes del despacho', 'Todo lo que espera por ti en todos tus clientes, primero lo más urgente.')
    + `<div class="cu-barra-libros"><div class="seg cu-tabs" role="group" aria-label="Qué ver">${tipos.map(([k, t]) => { const n = k ? T.filter(x => x.k === k).length : T.length; return `<button type="button" data-tipo-tarea="${k}" aria-pressed="${tipoTarea === k}">${t}${n ? ` (${n})` : ''}</button>`; }).join('')}</div></div>` + nota
    + (ver.length ? grupo('Urgente', ver.filter(t => t.urgente)) + grupo('Por revisar', ver.filter(t => !t.urgente)) : `<div class="caja vacio">${I.check} Nada pendiente aquí.</div>`);
}
function cierresPorMes(L) {
  const meses = [6, 5, 4, 3, 2, 1].map(k => moverMes(hoyMes(), -k));
  const celda = (c, m) => c.ultimo_cierre && m <= c.ultimo_cierre ? `<td><span class="cu-celda cu-celda--ok" title="${esc(c.nombre)}: ${esc(nombreMes(m))} cerrado">${I.check}<span class="oculto-visual">Cerrado</span></span></td>`
    : `<td><button type="button" class="cu-celda cu-celda--falta" data-falta="${esc(c.id)}" data-mes-falta="${m}" aria-label="${esc(c.nombre)}: qué falta para cerrar ${esc(nombreMes(m).toLowerCase())}">Falta</button></td>`;
  return cab('Cierres por período', 'Los últimos seis meses terminados de cada cliente. Los meses se cierran en orden, del más viejo al más nuevo.')
    + `<div class="caja caja--tabla"><table class="tabla cu-cierres"><thead><tr><th>Cliente</th>${meses.map(m => `<th>${esc(mesSolo(m).slice(0, 3))}</th>`).join('')}</tr></thead><tbody>${orden(L).map(c => `<tr><th scope="row">${esc(c.nombre)}</th>${meses.map(m => celda(c, m)).join('')}</tr>`).join('')}</tbody></table></div>`
    + `<ul class="cu-leyenda" aria-label="Qué significa cada color"><li><span class="cu-celda cu-celda--ok">${I.check}</span>Mes cerrado: ya no cambia.</li><li><span class="cu-celda cu-celda--falta">Falta</span>El mes terminó y sigue abierto. Toca para ver qué le falta.</li><li class="tenue">El mes en curso no aparece: todavía no termina.</li></ul>`;
}
V.despacho = () => {
  const L = lista, aqui = seccion();
  if (!L) return cab('Cartera de clientes', 'La contabilidad de todos tus negocios.') + `<div class="caja vacio">${falla ? 'No se pudo cargar la cartera. <button type="button" class="btn btn--mini btn--suave" id="reintentar-cartera">Reintentar</button>' : 'Cargando…'}</div>`;
  if (!L.length) return cab('Cartera de clientes', 'La contabilidad de todos tus negocios.') + '<div class="caja vacio">Todavía no llevas ningún negocio.</div>';
  return aqui === 'pendientes' ? pendientes(L) : aqui === 'cierres' ? cierresPorMes(L) : cartera(L);
};

/** Cómo un cliente te da acceso: el contador no puede agregarse solo, lo invita el dueño. */
function comoAnadir() {
  const correo = db.enModoReal() ? db.correoUsuario() : 'tu-correo@despacho.com';
  const mensaje = `Hola. Para llevar tu contabilidad necesito acceso en Enlaza Cuentas: entra a enlazastudio.com/cuentas, ve a Ajustes › Equipo y contador, escribe ${correo} y elige «Contador».`;
  dialogo('Añadir un cliente', `<p>El acceso te lo da el dueño del negocio. Son tres pasos:</p>
    <ol class="cu-pasos3"><li><b>Copia este mensaje</b> y mándaselo al dueño.</li><li><b>El dueño te invita</b> como «Contador» con tu correo.</li><li><b>Entra con ese mismo correo</b> y su negocio aparece en tu cartera.</li></ol>
    <textarea id="mensaje-invitar" class="cu-mensaje" rows="5" readonly aria-label="Mensaje para tu cliente">${esc(mensaje)}</textarea>
    <p class="nota">Si todavía no usa Enlaza Cuentas, primero crea su cuenta ahí mismo. Invitar a un contador requiere que su plan incluya equipo.</p>`,
  () => { navigator.clipboard?.writeText(mensaje).then(() => aviso('Mensaje copiado'), () => aviso('No se pudo copiar: selecciona el texto.', true)); }, 'Copiar mensaje');
}
async function abrirCliente(d) {
  if (d.abrirNegocio !== db.negocio().id && !(await cambiarDeNegocio(d.abrirNegocio))) return render();
  const ruta = d.ruta || 'resumen';
  quitarFiltros(''); fijar.mes(d.mesAbrir || hoyMes()); fijar.campanaAbierta(false);
  if (ruta === 'banco') verPorConciliar();
  history.pushState(null, '', `#/${ruta}`); render(); window.scrollTo(0, 0);
  aviso(`Ahora ves ${db.negocio().nombre}`);
}
/** Qué le falta a un cliente para cerrar un mes, sin salir de la cartera. Los meses van en orden: se muestra el que toca. */
async function queFalta(d) {
  if (d.falta !== db.negocio().id && !(await cambiarDeNegocio(d.falta))) return render();
  render();
  const pedido = d.mesFalta, m = db.mesPendienteAntes(pedido) ?? pedido, L = db.listaDeCierre(m), faltan = L.filter(x => !x.ok);
  const minus = x => nombreMes(x).toLowerCase();
  dialogo(esc(`${db.negocio().nombre} · ${nombreMes(pedido)}`), `${m !== pedido ? `<p class="cu-aviso-mini">${I.alerta}<span>Los meses se cierran en orden: antes de ${minus(pedido)} hay que cerrar <b>${minus(m)}</b>.</span></p>` : ''}
    <p><b>${faltan.length ? `Pasos pendientes de ${minus(m)}:` : `${nombreMes(m)} está listo para cerrar.`}</b> <span class="tenue">${L.length - faltan.length} de ${L.length} pasos listos.</span></p>
    ${faltan.length ? `<ul class="cu-faltan">${faltan.map(x => `<li><b>${esc(x.texto)}</b><small>${esc(x.ayuda)}</small></li>`).join('')}</ul>` : ''}`,
  () => { fijar.mes(m); history.pushState(null, '', '#/cierre'); render(); window.scrollTo(0, 0); }, `Ir al cierre de ${mesSolo(m)}`);
}
function filtrar() {
  let n = 0;
  $$('.cu-cartera li.cu-cli').forEach(li => { const ok = (!buscar || li.dataset.nombre.includes(buscar.toLowerCase())) && (!porEstado || li.dataset.estado === porEstado) && (!porMes || li.dataset.cierre < porMes); li.hidden = !ok; if (ok) n++; });
  const v = $('#sin-clientes'); if (v) v.hidden = n > 0;
}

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

/** Los eventos de esta vista (v = el contenedor #vista, o null si no hay vista). */
export function enlazarDespacho(v) {
  $('#form-contador')?.addEventListener('submit', e => { e.preventDefault(); const f = new FormData(e.target), c = f.get('correo'); db.invitarContador(c, f.get('rol') || 'contador').then(r => { if (r.error) return aviso(r.error, true); render(); aviso('Invitación lista. Dile a tu contador que entre con ese correo.'); }); });
  if (!v) return;
  $$('[data-rol-de]').forEach(sel => sel.addEventListener('change', () => db.cambiarRol(sel.dataset.rolDe, sel.value).then(ok => { render(); aviso(ok ? 'Rol cambiado' : 'No se pudo cambiar el rol.', !ok); })));
  if (rutaActual() !== 'despacho') cargado = false;
  if (rutaActual() === 'despacho' && !cargado) { cargado = true; db.despacho().then(x => { lista = x; falla = x === null; render(); }); }
  $('#anadir-cliente')?.addEventListener('click', comoAnadir);
  $('#reintentar-cartera')?.addEventListener('click', () => { cargado = false; falla = false; render(); });
  $('#buscar-cliente')?.addEventListener('input', e => { buscar = e.target.value; filtrar(); });
  $('#estado-cliente')?.addEventListener('change', e => { porEstado = e.target.value; filtrar(); });
  $('#mes-cliente')?.addEventListener('change', e => { porMes = e.target.value; filtrar(); });
  filtrar();
  v.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
    if (d.abrirNegocio) return abrirCliente(d);
    if (d.falta) return queFalta(d);
    if (d.detalle !== undefined) { const x = t.closest('li').querySelector('.cu-cli__mas'); x.hidden = !x.hidden; return t.setAttribute('aria-expanded', String(!x.hidden)); }
    if (d.verPendientes !== undefined) { tipoTarea = d.verPendientes; history.pushState(null, '', '#/despacho/pendientes'); return render(); }
    if (d.tipoTarea !== undefined) { tipoTarea = d.tipoTarea; return render(); }
    if (d.quitarInvitacion) return db.quitarInvitacion(d.quitarInvitacion).then(() => render());
    if (d.quitarContador) return dialogo('Quitar acceso', '<p>Tu contador ya no podrá ver la contabilidad de este negocio.</p>', () => { db.quitarContador(d.quitarContador).then(() => { render(); aviso('Acceso quitado'); }); }, 'Quitar');
  });
}
