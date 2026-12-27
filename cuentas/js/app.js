/* Enlaza Cuentas — interfaz. Sistema aparte del de canales: su propio menú, su propia dirección (/cuentas/),
   la misma cuenta de Enlaza. Rutas: #/resumen, #/ventas, #/gastos, #/banco, #/conexiones. */
import * as db from './datos.js?v=a362364d';
import { comaDecimal } from './numeros.js?v=44dca4f3';
import { alFinal, apilarTablas, mostrarPestanaElegida } from './tablas.js?v=8b1cd7e3';
import { I, LOGO_CUENTAS } from './iconos.js?v=08f49dad';
import { abrirRecorrido, enlazarAjustes, pantallaSinPlan, recorridoPrimeraVez, volverDePago } from './vistas/ajustes.js?v=e7ef08ad';
import { enlazarAsistente, panelAsistente } from './vistas/asistente.js?v=1617b455';
import { enlazarBanco } from './vistas/banco.js?v=e7ef08ad';
import { codigoGmail, enlazarBandeja, procesarBandeja } from './vistas/bandeja.js?v=83de01f6';
import { cajaCampana, campana, enlazarCampana } from './vistas/campana.js?v=83de01f6';
import { dialogoApertura, enlazarCierre } from './vistas/cierre.js?v=e7ef08ad';
import { enlazarClientes, verCliente } from './vistas/clientes.js?v=e7ef08ad';
import { $, $$, GRUPOS, PLAN_TXT, ROL_TXT, RUTAS, V, WA_ENLAZA, aviso, bloqueado, campanaAbierta, campo, definirRender, dinero, esc, fijar, hoyMes, leyendo, menuAbierto, mes, moverMes, opciones, ordenando, plural, rutaActual, rutaInicial, puedeDespacho, cambiarDeNegocio, filtros, quitarFiltros } from './vistas/comun.js?v=05028c2e';
import { enlazarConexiones } from './vistas/conexiones.js?v=702a2809';
import { enlazarDespacho, menuDespacho } from './vistas/despacho.js?v=1ed121a1';
import { enlazarEstados } from './vistas/estados.js?v=b2818bdc';
import { enlazarInventario } from './vistas/inventario.js?v=e7ef08ad';
import { enlazarLibros } from './vistas/libros.js?v=e7ef08ad';
import { enlazarMovimientos, procesar } from './vistas/movimientos.js?v=e7ef08ad';
import { enlazarPlanilla } from './vistas/planilla.js?v=8214749c';
import { enlazarProveedores, verProveedor } from './vistas/proveedores.js?v=e7ef08ad';
import { dialogoFiscal, enlazarResumen } from './vistas/resumen.js?v=5b60ae26';
import { abrirRegistrar, puedeRegistrar } from './vistas/registrar.js?v=b57ab156';

// ------------------------------------------------------------------ errores del navegador
// Si algo falla en la pantalla, se reporta para que Enlaza lo vea (ruta, mensaje, versión y navegador; nada del negocio).
addEventListener('error', e => db.reportarError({ ruta: location.hash, mensaje: e.message || String(e.error || 'error'), detalle: e.error?.stack || `${e.filename}:${e.lineno}` }));
addEventListener('unhandledrejection', e => db.reportarError({ ruta: location.hash, mensaje: e.reason?.message || String(e.reason || 'promesa rechazada'), detalle: e.reason?.stack || '' }));

// ------------------------------------------------------------------ guardado (modo real)
const claseGuardado = e => `cu-guardado${e.fallidos ? ' cu-guardado--mal' : e.guardando ? ' cu-guardado--va' : ''}`;
function textoGuardado() { const e = db.estadoGuardado(); return `<i class="cu-punto" aria-hidden="true"></i><span>${e.fallidos ? 'No se guardó todo' : e.guardando ? 'Guardando…' : 'Todo guardado'}</span>`; }
db.cuandoGuarde(e => { const g = document.getElementById('guardado'); if (g) { g.innerHTML = textoGuardado(); g.className = claseGuardado(e); } if (e.fallidos && !document.querySelector('.cu-no-guardado') && document.querySelector('.portal') && !document.querySelector('dialog[open]')) render(); });
addEventListener('beforeunload', e => { if (db.estadoGuardado().guardando) { e.preventDefault(); e.returnValue = ''; } });

// en computadora el menú se puede contraer a solo iconos; se recuerda en este navegador
let ladoMini = (() => { try { return localStorage.getItem('cuadre-lado') === 'mini'; } catch { return false; } })();
const textoPlegar = () => ladoMini ? 'Expandir el menú' : 'Contraer el menú';
function ponerTitulos() { $$('#lado nav a').forEach(a => { if (ladoMini) a.title = a.querySelector('span:not(.lado__caption)')?.textContent ?? ''; else a.removeAttribute('title'); }); }
function plegarLado() {
  ladoMini = !ladoMini;
  try { localStorage.setItem('cuadre-lado', ladoMini ? 'mini' : 'ancho'); } catch { /* navegador sin almacenamiento */ }
  $('.portal')?.classList.toggle('cu-mini', ladoMini);
  const b = $('#plegar-lado'); if (b) { b.title = textoPlegar(); b.setAttribute('aria-label', textoPlegar()); b.setAttribute('aria-expanded', String(!ladoMini)); }
  ponerTitulos();
}
let cuentaAbierta = false;   // sobrevive a los redibujos (llega una venta, un documento…)
function menuCuenta(abrir) {
  const b = $('#abrir-cuenta'), m = $('#menu-cuenta'); cuentaAbierta = abrir && !!m; if (!b || !m) return;
  m.hidden = !abrir; b.setAttribute('aria-expanded', String(abrir));
}

function marco(ruta, cuerpo) {
  const N = db.negocio(), R = db.mes(mes);
  const pend = db.porRevisar().length;
  const contador = r => r === 'banco' && ordenando ? '<i class="cu-ord cu-ord--mini" role="img" aria-label="La IA está ordenando el banco" title="La IA está ordenando el banco"><i></i><i></i><i></i><i></i><i></i></i>'
    : r === 'bandeja' && pend ? `<b title="${plural(pend, 'factura por revisar', 'facturas por revisar')}">${pend}</b>` : r === 'banco' && R.sinCuadrar ? `<b title="${plural(R.sinCuadrar, 'movimiento sin cuadrar', 'movimientos sin cuadrar')}">${R.sinCuadrar}</b>` : '';
  const candado = r => (r === 'planilla' || r === 'proveedores') && !db.permite(r) ? `<i class="cu-plan-tag" title="Viene en el plan ${PLAN_TXT[db.FUNCION_PLAN[r]]}">${PLAN_TXT[db.FUNCION_PLAN[r]]}</i>` : '';
  const enlace = r => { const [, nombre, ic] = RUTAS.find(x => x[0] === r), t = r === 'bandeja' ? 'Documentos' : nombre; return `<a href="#/${r}" class="${r === ruta ? 'activo' : ''}"${r === ruta ? ' aria-current="page"' : ''}>${I[ic]}<span>${t}</span>${contador(r)}${candado(r)}</a>`; };
  const cartera = ruta === 'despacho', llevaVarios = puedeDespacho() && db.negocios().length > 1;
  const menu = cartera ? menuDespacho(N) : GRUPOS().map(([g, rs]) => `<div class="lado__bloque" role="group" aria-label="${g}">${rs.map(enlace).join('')}</div>`).join('');
  const opcionesNegocio = db.negocios().map(x => `<option value="${esc(x.id)}"${x.id === N.id ? ' selected' : ''}>${esc(x.nombre)}</option>`).join('');
  const contexto = !cartera && llevaVarios ? `<nav class="cu-contexto" aria-label="Negocio abierto"><a href="#/despacho">← <span class="cu-contexto__largo">Volver a la cartera</span><span class="cu-contexto__corto">Cartera</span></a><span class="cu-contexto__miga">Despacho ›</span><select id="cambiar-negocio" aria-label="Negocio abierto">${opcionesNegocio}</select></nav>` : '';
  const varios = !puedeDespacho() && db.negocios().length > 1 ? `<label class="cu-negocio"><span>Negocio</span><select id="cambiar-negocio">${db.negocios().map(x => `<option value="${esc(x.id)}"${x.id === N.id ? ' selected' : ''}>${esc(x.nombre)}${x.rol === 'contador' ? ' (contador)' : ''}</option>`).join('')}</select></label>` : '';
  const nombreCuenta = cartera ? 'Tu despacho' : N.nombre;
  const quien = db.enModoReal() ? `${db.correoUsuario()}${!cartera && db.rol() === 'contador' ? ' · contador' : ''}` : 'Demostración';
  return `<div class="portal${menuAbierto ? ' menu-abierto' : ''}${ladoMini ? ' cu-mini' : ''}">
    <button type="button" class="cu-saltar" id="saltar">Ir al contenido</button>
    <aside class="lado" id="lado">
      <div class="cu-marca-fila"><a class="cu-logo cu-logo--lado" href="#/${cartera ? 'despacho' : 'resumen'}" aria-label="Enlaza Cuentas, ir al inicio">${LOGO_CUENTAS('cu-m')}<span class="cu-logo__txt"><small>Enlaza</small><b>Cuentas</b></span></a>${cartera ? '' : campana()}<button type="button" class="icono-btn cu-plegar" id="plegar-lado" aria-controls="lado" aria-expanded="${!ladoMini}" aria-label="${textoPlegar()}" title="${textoPlegar()}">${I.plegar}</button></div>
      ${!cartera && puedeRegistrar() ? `<button type="button" class="btn cu-registrar" data-registrar aria-label="Registrar" title="Registrar una venta, un gasto, un documento o un pago">${I.mas}<span>Registrar</span></button>` : ''}
      ${cartera ? '' : varios}<nav class="lado__nav" aria-label="Enlaza Cuentas">${menu}</nav>
      <div class="lado__pie">
        <div class="cu-cuenta">
          <button type="button" class="cu-cuenta__boton" id="abrir-cuenta" aria-expanded="${cuentaAbierta}" aria-controls="menu-cuenta" title="Tu cuenta: ayuda, opinión, canales y salir">
            <span class="mini-av" aria-hidden="true">${esc((cartera ? 'DC' : (N.nombre || '?').slice(0, 2)).toUpperCase())}</span>
            <span class="cu-cuenta__txt"><b>${esc(nombreCuenta)}</b>${db.enModoReal() ? `<span class="${claseGuardado(db.estadoGuardado())}" id="guardado" aria-live="polite">${textoGuardado()}</span>` : '<small>Demostración</small>'}</span>
            <span class="cu-cuenta__flecha" aria-hidden="true">${I.selector}</span>
          </button>
          <div class="cu-cuenta__menu" id="menu-cuenta"${cuentaAbierta ? '' : ' hidden'}>
            <p><b>${esc(nombreCuenta)}</b><small>${esc(quien)}</small></p>
            <button type="button" id="ver-recorrido">${I.info}<span>Ver el recorrido</span></button>
            <a class="cu-opinion" href="https://wa.me/${WA_ENLAZA}?text=${encodeURIComponent(`Hola, tengo un comentario sobre Enlaza Cuentas (pantalla ${RUTAS.find(x => x[0] === ruta)?.[1] ?? ruta}, plan ${PLAN_TXT[db.plan()]}): `)}" target="_blank" rel="noopener" title="Qué mejorar o qué no entendiste">${I.estrella}<span>Danos tu opinión</span></a>
            <a href="/app/" title="WhatsApp y otros canales">${I.chat}<span>Enlaza canales</span></a>
            <button type="button" class="cu-salir" id="salir">${I.salir}<span>${db.enModoReal() ? 'Salir' : 'Salir de la demostración'}</span></button>
          </div>
        </div>
      </div>
    </aside>
    ${menuAbierto ? '<div class="cu-velo" id="velo"></div>' : ''}
    <div class="cuerpo">
      <header class="cu-movil"><button type="button" class="icono-btn" id="abrir-menu" aria-controls="lado" aria-expanded="${menuAbierto}" aria-label="Menú">${I.menu}</button><a class="cu-logo cu-logo--movil" href="#/resumen" aria-label="Enlaza Cuentas">${LOGO_CUENTAS('cu-c')}<span class="cu-logo__txt"><small>Enlaza</small><b>Cuentas</b></span></a>${!cartera && puedeRegistrar() ? `<button type="button" class="cu-registrar-movil" data-registrar aria-label="Registrar">${I.mas}</button>` : ''}${cartera ? '' : campana()}</header>
      ${contexto}
      ${db.enModoReal() ? '' : '<div class="demo-banda">' + I.info + '<span><b>Demostración.</b> Datos de ejemplo; lo que cambies se queda en este navegador.</span><label class="cu-ver-como">Ver como <select id="ver-como">' + [['dueno', 'Dueño'], ...db.ROLES.map(([r, t]) => [r, t])].map(([r, t]) => `<option value="${r}"${db.rol() === r ? ' selected' : ''}>${t}</option>`).join('') + '</select></label><label class="cu-ver-como">Plan <select id="ver-plan">' + ['esencial', 'negocio', 'completo'].map(p => `<option value="${p}"${db.plan() === p ? ' selected' : ''}>${PLAN_TXT[p]}</option>`).join('') + '</select></label><span class="demo-banda__botones"><button type="button" class="btn btn--suave btn--mini" id="demo-salir">' + I.salir + ' Salir</button><button type="button" class="btn btn--tinta btn--mini" id="demo-crear">Crear mi cuenta</button></span></div>'}
      ${db.listo() ? '' : '<div class="caja cu-falta">Enlaza Cuentas todavía no está activado en tu cuenta. Escríbenos y lo activamos.</div>'}
      ${db.pruebaHasta() ? (() => { const h = Math.max(1, Math.round((new Date(db.pruebaHasta()) - Date.now()) / 36e5)); return `<div class="caja cu-prueba">${I.estrella}<span><b>Prueba gratis:</b> te ${h === 1 ? 'queda 1 hora' : h < 48 ? `quedan ${h} horas` : `quedan ${Math.round(h / 24)} días`} con el plan Negocio. Todo lo que registres se queda contigo.</span><a href="#/ajustes" class="btn btn--tinta btn--mini" data-ir-plan>Elegir mi plan</a></div>`; })() : ''}
      ${db.estadoGuardado().fallidos ? `<div class="caja cu-no-guardado" role="alert">${I.alerta}<span><b>${plural(db.estadoGuardado().fallidos, 'cambio no se guardó', 'cambios no se guardaron')}.</b> Recarga para ver lo que de verdad quedó guardado y vuelve a hacer lo que faltó.</span><button type="button" class="btn btn--tinta btn--mini" id="recargar-datos">Recargar</button></div>` : ''}
      ${ROL_TXT[db.rol()] ? `<div class="caja cu-rol">${I.info}<span><b>${ROL_TXT[db.rol()][0]}</b> ${ROL_TXT[db.rol()][1]}</span></div>` : ''}
      <main class="vista" id="vista" tabindex="-1">${cuerpo}</main>
    </div>${cartera ? '' : cajaCampana() + panelAsistente()}</div>`;
}
for (const [r, titulo] of [['planilla', 'Planilla'], ['proveedores', 'Proveedores']]) {
  const vista = V[r];
  V[r] = () => db.permite(r) ? vista() : `<div class="cab-vista"><div><h1>${titulo}</h1><p>Viene en el plan ${PLAN_TXT[db.FUNCION_PLAN[r]]}.</p></div></div>${bloqueado(r)}`;
}

// ------------------------------------------------------------------ dibujar y eventos
function enlazar() {
  $('#recargar-datos')?.addEventListener('click', async e => { e.currentTarget.disabled = true; const ok = await db.recargar(); render(); aviso(ok ? 'Datos recargados desde la base' : 'No se pudo recargar. Revisa tu conexión.', !ok); });
  ponerTitulos();
  $('#plegar-lado')?.addEventListener('click', plegarLado);
  $('#abrir-cuenta')?.addEventListener('click', () => menuCuenta($('#menu-cuenta').hidden));
  $$('#menu-cuenta a, #menu-cuenta button').forEach(x => x.addEventListener('click', () => menuCuenta(false)));
  $('#salir')?.addEventListener('click', async () => { await db.guardadoListo(); await db.salir(); history.replaceState(null, '', location.pathname); entrar(); });
  $('#demo-salir')?.addEventListener('click', async () => { await db.guardadoListo(); await db.salir(); history.replaceState(null, '', location.pathname); entrar(); });
  $('#demo-crear')?.addEventListener('click', async () => { await db.guardadoListo(); await db.salir(); history.replaceState(null, '', location.pathname + '#registro'); registro(); });
  $('#cambiar-negocio')?.addEventListener('change', async e => { const ok = await cambiarDeNegocio(e.target.value); render(); if (ok) aviso(`Ahora ves ${db.negocio().nombre}`); });
  const v = $('#vista');
  enlazarCampana(v);
  enlazarBanco(v);
  enlazarResumen(v);
  enlazarMovimientos(v);
  enlazarProveedores(v);
  enlazarClientes(v);
  enlazarPlanilla(v);
  enlazarInventario(v);
  enlazarConexiones(v);
  enlazarBandeja(v);
  enlazarLibros(v);
  enlazarEstados(v);
  enlazarCierre(v);
  enlazarAjustes(v);
  enlazarDespacho(v);
  if (!v) return;
  v.addEventListener('click', e => { const a = e.target.closest('a[data-ir-mes]'); if (a) fijar.mes(a.dataset.irMes); }, true);
  $('#ver-recorrido')?.addEventListener('click', abrirRecorrido);
  $$('[data-registrar]').forEach(b => b.addEventListener('click', abrirRegistrar));
  $$('[data-ir-plan]').forEach(a => a.addEventListener('click', () => { fijar.ajustesTab('plan'); }));
  $('#ver-plan')?.addEventListener('change', e => { db.verPlanDemo(e.target.value); render(); aviso(`Ahora ves Enlaza Cuentas con el plan ${PLAN_TXT[e.target.value]}.`); });
  $('#ver-como')?.addEventListener('change', e => { const r = e.target.value; db.verComoDemo(r); render(); aviso(`Ahora ves Enlaza Cuentas como ${r === 'dueno' ? 'el dueño' : `«${(db.ROLES.find(x => x[0] === r) ?? [])[1]}»`}`); });
  $('#saltar')?.addEventListener('click', () => $('#vista')?.focus());
   // un enlace #vista cambiaría la ruta
  $('#abrir-menu')?.addEventListener('click', () => { fijar.menuAbierto(!menuAbierto); render(); if (menuAbierto) ($('#lado nav a.activo') ?? $('#lado a'))?.focus(); });
  $('#velo')?.addEventListener('click', () => { fijar.menuAbierto(false); render(); });
  $$('#lado nav a').forEach(a => a.addEventListener('click', () => { fijar.menuAbierto(false); }));
  const irMayor = e => {
    const ac = e.target.closest('[data-abrir-conteo]'); if (ac && !e.target.closest('button')) { fijar.conteoAbierto(ac.dataset.abrirConteo); render(); window.scrollTo(0, 0); return true; }
    const ap = e.target.closest('[data-abrir-planilla]'); if (ap && !e.target.closest('button')) { fijar.planillaAbierta(ap.dataset.abrirPlanilla); render(); window.scrollTo(0, 0); return true; }
    const pv = e.target.closest('[data-ver-proveedor]'); if (pv && !e.target.closest('button')) { verProveedor(pv.dataset.verProveedor); return true; }
    const cl = e.target.closest('[data-ver-cliente]'); if (cl && !e.target.closest('button')) { verCliente(cl.dataset.verCliente); return true; }
    const f = e.target.closest('[data-ver-mayor]'); if (!f || e.target.closest('button')) return false; fijar.cuentaMayor(f.dataset.verMayor); fijar.libroTab('mayor'); render(); window.scrollTo(0, 0); return true; };
  v.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[data-ver-mayor], [data-ver-proveedor], [data-ver-cliente], [data-abrir-planilla], [data-abrir-conteo]')) { e.preventDefault(); irMayor(e); } });
  v.addEventListener('dragover', e => { const z = e.target.closest?.('#zona'); if (z && !leyendo) { e.preventDefault(); z.classList.add('subir4--encima'); } });
  v.addEventListener('dragleave', e => e.target.closest?.('#zona')?.classList.remove('subir4--encima'));
  v.addEventListener('drop', e => { const z = e.target.closest?.('#zona'); if (!z) return; e.preventDefault(); if (e.dataTransfer?.files?.length && !leyendo) (z.dataset.tipo === 'bandeja' ? procesarBandeja(e.dataTransfer.files) : procesar(z.dataset.tipo, e.dataTransfer.files)); });
  v.addEventListener('click', e => {
    if (irMayor(e)) return;
    const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
    if (d.mes) { fijar.mes(moverMes(mes, +d.mes)); return render(); }
    if (d.guiaAccion === 'apertura') return dialogoApertura();
    if (d.guiaAccion === 'fiscal') return dialogoFiscal();
    if (d.filtro) { filtros[d.filtro] = d.valor; return render(); }
    if (d.quitarFiltros) { quitarFiltros(d.quitarFiltros); return render(); }
    if (d.irMes) { fijar.mes(d.irMes); fijar.periodoBanco('mes'); fijar.limiteBanco(100); if (d.irConc) fijar.bancoTab('conciliacion'); render(); return window.scrollTo({ top: 0, behavior: 'smooth' }); }
  });
  v.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.filtroMas && (t.value || t.dataset.todos !== undefined)) { filtros[t.dataset.filtroMas] = t.value; return render(); }
    if (t.id === 'archivo' && t.files?.length) return $('#zona')?.dataset.tipo === 'bandeja' ? procesarBandeja(t.files) : procesar($('#zona')?.dataset.tipo || 'gastos', t.files);
  });
}
function render() {
  const r = rutaActual();
  const y = window.scrollY;
  document.body.innerHTML = marco(r, db.listo() && !db.habilitado() && r !== 'ajustes' ? pantallaSinPlan() : V[r]());
  document.title = `${RUTAS.find(x => x[0] === r)[1]} · Enlaza Cuentas`;
  window.scrollTo(0, y);
  apilarTablas();
  alFinal();
  mostrarPestanaElegida();
  enlazar();
  enlazarAsistente();
  recorridoPrimeraVez();
  limitarPorRol();
}
definirRender(render);
// solo mira: se apagan los controles que cambian algo (la base igual no lo deja); registra: no anula, no edita, no cobra ni paga
const SIEMPRE = '[role=tab], [data-mes], [data-libro], [data-estados-tab], [data-estados-vista], [data-cierre-tab], [data-planilla-tab], [data-gastos-tab], [data-ventas-tab], [data-banco-tab], [data-ajustes-tab], [data-cuenta-sel], [data-ver-archivo], [data-ver-mayor], [data-abrir-planilla], [data-abrir-conteo], [data-campana], #todo-visto, #salir, #cambiar-negocio, #cuenta-mayor, .cu-imprimir, #exportar, #exportar-libros, #descargar-json, #descargar-excel, #resumen-semanal, [data-tipo-banco], [data-activar-dos-pasos], [data-quitar-dos-pasos], #form-clave-nueva input, #form-clave-nueva button, #recargar-datos, #volver-conteos, [data-periodo], [data-comprobantes], [data-ver-como], [data-abrir-negocio], [name=buscar], [type=search], select[id^=periodo], #ver-como';
const NO_REGISTRA = '[data-anular-venta], [data-anular-gasto], [data-anular-cobro], [data-anular-pago], [data-anular-conteo], [data-editar-venta], [data-editar-gasto], [data-cobrar], [data-pagar], [data-aprobar-conteo], [data-borrar-conteo], [data-quitar-producto], [data-editar-producto], [data-deshacer], #nuevo-producto, #pegar-productos';
function limitarPorRol() {
  const r = db.rol(), v = $('#vista'); if (!v || (r !== 'mira' && r !== 'registra')) return;
  if (r === 'registra') { $$(NO_REGISTRA, v).forEach(b => { b.disabled = true; b.title = 'Esto lo hace el dueño o el contador'; }); return; }
  $$('button, input, select, textarea', v).forEach(el => { if (!el.matches(SIEMPRE)) { el.disabled = true; if (el.tagName === 'BUTTON') el.title = 'Solo puedes mirar'; } });
  $$('.cu-zona, .zona', v).forEach(z => z.remove());
}
document.addEventListener('change', e => { if (e.target.matches?.('dialog [name=forma]')) { const v = e.target.closest('dialog').querySelector('[data-vence]'); if (v) v.hidden = e.target.value !== 'credito'; } });
// la campana: «Ver» marca el aviso como visto; un clic fuera o Esc la cierra
document.addEventListener('click', e => {
  const a = e.target.closest('[data-visto]');
  if (a) { db.marcarVisto([a.dataset.visto]); fijar.campanaAbierta(false); if (location.hash === a.getAttribute('href')) render(); return; }
  if (!e.target.closest('.cu-cuenta')) menuCuenta(false);
  if (campanaAbierta && !e.target.closest('.cu-campana, .cu-campana__caja')) { fijar.campanaAbierta(false); render(); }
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
  if (cuentaAbierta) { menuCuenta(false); $('#abrir-cuenta')?.focus(); }
  else if (campanaAbierta) { fijar.campanaAbierta(false); render(); $$('[data-campana]').find(b => b.offsetParent)?.focus(); }
  else if (menuAbierto) { fijar.menuAbierto(false); render(); $('#abrir-menu')?.focus(); }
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
comaDecimal();
window.addEventListener('hashchange', e => {
  const d = document.querySelector('dialog[open][data-escrito]');
  if (d) { history.pushState(null, '', e.oldURL); const p = d.querySelector('.dialogo__error'); if (p) p.textContent = 'Todavía no se ha guardado: guarda o cancela antes de cambiar de pantalla.'; return; }
  V.historial.listo = false; if (document.querySelector('.portal')) render(); });

// ------------------------------------------------------------------ entrar con la cuenta de Enlaza
// la página de presentación de Enlaza Cuentas (en local, la publicada)
const PORTADA = /(^|\.)enlazastudio\.com$/.test(location.hostname) ? '/' : 'https://enlazastudio.com/';
// La escena de la entrada: el hilo de Enlaza va encendiendo el recorrido de una factura (llega, se lee, cuadra y queda lista).
const HISTORIA = [
  ['Llega', 'Factura de ENSA · $193.70', 'A tu correo de facturas'],
  ['La lee la IA', 'Gasto · Servicios', 'Sin teclear: tú la apruebas'],
  ['Cuadra', 'Encontró el pago en tu banco', '42 de 43 movimientos'],
  ['Lista', 'Saldo $<span class="cu-saldo-n">12,580.50</span>', 'Libros para tu contador'],
];
const sinMovimiento = matchMedia('(prefers-reduced-motion: reduce)').matches;
const montoSaldo = n => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function contarSaldo(el, hasta, desde = 0, ms = 1700) {
  const t0 = performance.now();
  (function paso(t) { if (!el.isConnected) return; const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3);
    el.textContent = montoSaldo(desde + (hasta - desde) * e); if (k < 1) requestAnimationFrame(paso); })(t0);
}
new MutationObserver(() => {
  const arte = document.querySelector('.ez-escenario:not([data-viva])'); if (!arte || sinMovimiento) return;
  arte.dataset.viva = '1';
  const n = arte.querySelector('.cu-saldo-n'); if (!n) return;
  // cuenta cuando el hilo llega al último nudo (el ciclo de la hoja de estilos dura 12 s)
  const contar = () => setTimeout(() => { if (n.isConnected) contarSaldo(n, 12580.5, 9800); }, 4800);
  contar();
  const ciclo = setInterval(() => { if (!n.isConnected) return clearInterval(ciclo); contar(); }, 12000);
}).observe(document.body, { childList: true });
let cuadro = 0;
document.addEventListener('pointermove', e => {
  if (sinMovimiento || cuadro) return;
  cuadro = requestAnimationFrame(() => { cuadro = 0; const a = document.querySelector('.ez-escenario'); if (!a) return;
    const r = a.getBoundingClientRect(); if (!r.width || !r.height) return; a.style.setProperty('--mx', ((e.clientX - r.left) / r.width - .5).toFixed(3)); a.style.setProperty('--my', ((e.clientY - r.top) / r.height - .5).toFixed(3)); });
});
const pantalla = cuerpo => `<main class="entrar cu-entrar"><div class="entrar__caja"><a class="cu-volver-portada" href="${PORTADA}">${I.flecha}<span>Volver a enlazastudio.com</span></a><a class="cu-logo" href="${PORTADA}" aria-label="Enlaza Cuentas: ir a enlazastudio.com">${LOGO_CUENTAS('cu-e')}<span class="cu-logo__txt"><small>Enlaza</small><b>Cuentas</b></span></a>${cuerpo}
    <p class="entrar__seguro">${I.escudo}<span>Tus datos están protegidos. Cada negocio ve solo lo suyo.</span></p></div>
    <div class="ez-escenario" aria-hidden="true"><svg class="ez-anillos" viewBox="0 0 200 140" aria-hidden="true"><circle cx="72" cy="70" r="56"/><circle cx="128" cy="70" r="56"/></svg>
      <p class="ez-lema">Tus cuentas, <em>cuadradas.</em></p>
      <ol class="ez-hilo">${HISTORIA.map(([paso, que, mas], k) => `<li style="--k:${k}"><i></i><div><small>${paso}</small><b>${que}</b><span>${mas}</span></div></li>`).join('')}</ol>
      <span class="ez-moneda" style="--x:56%;--d:0s">+$24.75</span><span class="ez-moneda" style="--x:66%;--d:1.7s">+$18.00</span><span class="ez-moneda" style="--x:76%;--d:3.2s">+$9.50</span>
      <img class="ez-persona" src="img/login-personaje.webp" alt="" width="1304" height="1616" decoding="async">
      <p class="ez-pie">Ejemplo</p>
    </div></main>`;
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
const ICO_CANDADO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>';
const ICO_OJO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
const zonaGoogle = `<div class="caja-google" id="caja-google" hidden><button type="button" class="btn-google" id="con-google">${G_GOOGLE}<span>Continuar con Google</span></button><p class="dialogo__error" role="alert" id="error-google"></p><div class="separador"><span>o con tu correo</span></div></div>`;
function entrar(motivo = '') {
  const real = db.hayConexion();
  document.body.innerHTML = pantalla(`<h1>Entra a <em>Enlaza Cuentas</em></h1><p>Con tu cuenta de Enlaza Studio.</p>${real ? zonaGoogle : ''}
    ${real ? `<form id="form-entrar">${campo('Correo', `<span class="campo__caja">${I.correo}<input name="correo" type="email" required autocomplete="email" placeholder="tu@negocio.com"></span>`)}${campo('Contraseña', `<span class="campo__caja">${ICO_CANDADO}<input name="clave" type="password" required autocomplete="current-password" placeholder="Ingresa tu contraseña"><button type="button" class="campo__ojo" id="ver-clave" aria-label="Mostrar u ocultar la contraseña">${ICO_OJO}</button></span>`)}
      <p class="dialogo__error" role="alert" id="error-entrar">${esc(motivo || db.errorDelEnlace)}</p><button class="btn btn--tinta btn--ancho" id="boton-entrar">Entrar</button>
      <button type="button" class="btn btn--suave btn--ancho" id="por-codigo">Mejor envíame un código al correo</button>
      <p class="nota cu-olvide"><a href="#" id="olvide-clave">¿Olvidaste tu contraseña?</a></p></form><div class="separador"><span>o</span></div>` : ''}
    <button class="btn btn--suave btn--ancho" id="demo">${I.play} Ver la demostración</button>
    ${real ? `<p class="entrar__registro">¿Todavía no tienes cuenta de Enlaza? <a href="#" id="ir-registro">Crea tu cuenta ${I.flecha}</a></p>` : ''}`);
  document.title = 'Entrar · Enlaza Cuentas';
  botonGoogle();
  $('#ver-clave')?.addEventListener('click', () => { const c = $('[name=clave]'); c.type = c.type === 'password' ? 'text' : 'password'; });
  $('#demo').addEventListener('click', async () => { await db.entrarDemo(); location.hash = '#/resumen'; render(); });
  $('#ir-registro')?.addEventListener('click', e => { e.preventDefault(); history.pushState(null, '', location.pathname + '#registro'); registro(); });
  $('#por-codigo')?.addEventListener('click', () => { const c = String($('[name=correo]').value).trim(); if (!c) return $('#error-entrar').textContent = 'Escribe tu correo primero.';
    enviarEntrada($('#por-codigo'), 'Enviando…', $('#error-entrar'), async () => { const er = await db.enviarCodigo(c); if (er) return er; porCambiarClave = false; pedirCodigo(c, 'email'); }); });
  // se entra con un código al correo y de ahí directo a poner la contraseña nueva
  $('#olvide-clave')?.addEventListener('click', e => { e.preventDefault(); const c = String($('[name=correo]').value).trim(); if (!c) return $('#error-entrar').textContent = 'Escribe tu correo y vuelve a tocar «¿Olvidaste tu contraseña?».';
    enviarEntrada($('#por-codigo'), 'Enviando…', $('#error-entrar'), async () => { const er = await db.enviarCodigo(c, { soloCuentaQueExiste: true }); if (er) return er; porCambiarClave = true; pedirCodigo(c, 'email'); }); });
  $('#form-entrar')?.addEventListener('submit', e => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target));
    enviarEntrada($('#boton-entrar'), 'Entrando…', $('#error-entrar'), async () => { const r = await db.entrarConClave(String(d.correo).trim(), String(d.clave)); if (r.error) return r.error; seguir(r.estado); }); });
}
/** El nombre que la persona escribió en la portada de Enlaza, para que no lo escriba dos veces. */
function negocioDeLaPortada() {
  try { return (sessionStorage.getItem('enlaza-negocio') || '').slice(0, 80); } catch { return ''; }
}
window.addEventListener('popstate', () => { if (document.querySelector('#form-registro') && location.hash !== '#registro') entrar(); });
function registro() {
  document.body.innerHTML = pantalla(`<h1>Crea tu <em>cuenta</em></h1><p>Una sola cuenta de Enlaza Studio para Enlaza Cuentas y para tus canales.</p><ul class="ez-fijo"><li>7 días de prueba</li><li>Sin tarjeta</li></ul>${zonaGoogle}
    <form id="form-registro">${campo('Nombre del negocio', `<span class="campo__caja">${I.tienda}<input name="negocio" required maxlength="80" autocomplete="organization" placeholder="Tu negocio" value="${esc(negocioDeLaPortada())}"></span>`)}${campo('Tu nombre', `<span class="campo__caja">${I.usuario}<input name="dueno" maxlength="80" autocomplete="name" placeholder="Cómo te llamas"></span>`)}
      ${campo('Correo', `<span class="campo__caja">${I.correo}<input name="correo" type="email" required autocomplete="email" placeholder="tu@negocio.com"></span>`)}${campo('Contraseña', `<span class="campo__caja">${ICO_CANDADO}<input name="clave" type="password" required minlength="8" autocomplete="new-password" placeholder="Al menos 8 caracteres"><button type="button" class="campo__ojo" id="ver-clave" aria-label="Mostrar u ocultar la contraseña">${ICO_OJO}</button></span>`)}
      <p class="dialogo__error" role="alert" id="error-registro"></p><button class="btn btn--tinta btn--ancho">Crear cuenta</button></form>
    <p class="nota">¿Ya tienes cuenta? <a href="#" id="ir-entrar"><b>Entrar</b></a></p>`);
  botonGoogle();
  $('#ver-clave')?.addEventListener('click', () => { const c = $('[name=clave]'); c.type = c.type === 'password' ? 'text' : 'password'; });
  $('#ir-entrar').addEventListener('click', e => { e.preventDefault(); history.replaceState(null, '', location.pathname); entrar(); });
  $('#form-registro').addEventListener('submit', e => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target));
    enviarEntrada($('button', e.target), 'Creando…', $('#error-registro'), async () => { const r = await db.crearCuenta({ correo: String(d.correo).trim(), clave: String(d.clave), negocio: String(d.negocio).trim(), dueno: String(d.dueno).trim() });
      if (r.error) return r.error; if (r.confirmar) return pedirCodigo(String(d.correo).trim(), 'signup'); seguir(r.estado); }); });
}
function pedirCodigo(correo, tipo) {
  document.body.innerHTML = pantalla(`<h1>Revisa tu <em>correo</em></h1><p>Te enviamos un código de ${db.LARGO_CODIGO} números a <b>${esc(correo)}</b>.</p>
    <form id="form-codigo">${campo('Código', `<input name="codigo" inputmode="numeric" autocomplete="one-time-code" required maxlength="${db.LARGO_CODIGO + 2}">`)}<p class="dialogo__error" role="alert" id="error-codigo"></p><button class="btn btn--tinta btn--ancho">Entrar</button></form>
    <button type="button" class="btn btn--suave btn--ancho" id="volver">Volver</button>`);
  $('#volver').addEventListener('click', () => entrar());
  $('#form-codigo').addEventListener('submit', e => { e.preventDefault(); const c = new FormData(e.target).get('codigo');
    enviarEntrada($('button', e.target), 'Revisando…', $('#error-codigo'), async () => { const r = await db.verificarCodigo(correo, c, tipo); if (r.error) return r.error; seguir(r.estado); }); });
}
const PAISES = [['Panamá', '+507'], ['Costa Rica', '+506'], ['Colombia', '+57'], ['México', '+52'], ['Guatemala', '+502'], ['Honduras', '+504'], ['El Salvador', '+503'],
  ['Nicaragua', '+505'], ['República Dominicana', '+1'], ['Venezuela', '+58'], ['Ecuador', '+593'], ['Perú', '+51'], ['Chile', '+56'], ['Argentina', '+54'], ['Estados Unidos', '+1'], ['España', '+34'], ['Otro', '+']];
function bienvenida() {
  const conNegocio = !!db.negocio()?.id && db.enModoReal() && db.negocios().length > 0;
  const nombreNeg = conNegocio ? db.negocio().nombre : '';
  document.body.innerHTML = pantalla(`<h1>Cuéntanos de <em>tu negocio</em></h1><p>Un minuto y entras a trabajar${conNegocio ? '' : ''}. Con esto preparamos Enlaza Cuentas para ti.</p>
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
      <button class="btn btn--tinta btn--ancho">Empezar mi prueba gratis de 7 días</button>
      <p class="tenue cu-bien__nota">7 días con el plan Negocio, sin tarjeta. Tus datos son tuyos: solo los usamos para tu cuenta.</p>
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
  document.body.innerHTML = pantalla(`<h1>Verificación en <em>dos pasos</em></h1><p>Escribe el código de 6 números de tu app de códigos.</p>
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
  if (porCambiarClave) { porCambiarClave = false; fijar.ajustesTab('seguridad'); location.hash = '#/ajustes'; render(); return aviso('Ya entraste. Ahora pon tu contraseña nueva.'); }
  if (!location.hash.startsWith('#/')) location.hash = `#/${rutaInicial()}`;
  render();
}
let porCambiarClave = false;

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

// al bajar por la página, se esconde el globo de ayuda del asistente para no tapar nada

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
