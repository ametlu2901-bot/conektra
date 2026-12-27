// Ajustes: negocio, equipo, apariencia, datos, historial, seguridad, tu plan y el recorrido.
import * as db from '../datos.js?v=a362364d';
import { PLANES, calcularPlan, sinVencimiento } from '../planes.js?v=e263e3e5';
import { I } from '../iconos.js?v=08f49dad';
import { iniciarRecorrido, recorridoAbierto } from '../recorrido.js?v=cf337759';
import { libroEnlaza } from '../excel.js?v=862ae90a';
import { alCambiarDeNegocio, $, $$, FORMA, V, WA_ENLAZA, ajustesTab, aviso, bloqueado, campo, dialogo, dinero, esc, fechaCorta, fijar, libroTab, nombreMes, opciones, plural, render, rutaActual } from './comun.js?v=05028c2e';
import { hoy } from './movimientos.js?v=e7ef08ad';

let planEmbudo = null;
let planAdmin = null;
let planErrores = null;
let planMeses = 1;
let planElegido = '';
let planCargando = false;
let planInfo = null;
let celularYappy = '', ordenYappy = null, esperandoYappy = null;   // Botón de Yappy (se confirma solo)
let estadoDosPasos = null;
let filtroHist = '';
let cargoEquipo = false;
alCambiarDeNegocio(() => { planInfo = null; usoPlan = null; planElegido = ''; planMeses = 1; planCargando = false; celularYappy = ''; ordenYappy = esperandoYappy = null; cargoEquipo = false; filtroHist = ''; V.historial.listo = false; V.historial.cargando = false; });
export function tablaCategorias() {
  const cuentas = db.catalogo().filter(([c, , t]) => t === 'gasto' || /^12/.test(c));
  const opciones = actual => cuentas.map(([c, n]) => `<option value="${c}"${c === actual ? ' selected' : ''}>${c} · ${esc(n)}</option>`).join('');
  return `<section class="caja cu-caja"><h3>Categorías de gasto</h3><p class="tenue">Cada gasto va a la cuenta de su categoría. Cambia la cuenta de una categoría o agrega las tuyas (por ejemplo, «Uniformes» → 5111).</p>
    <table class="cu-estado cu-cats"><tbody>${db.categorias().map(c => `<tr><td>${esc(c)}</td><td><select data-cat-cuenta="${esc(c)}" aria-label="Cuenta de ${esc(c)}">${opciones(db.cuentaDeCategoria(c))}</select></td></tr>`).join('')}</tbody></table>
    <form id="form-categoria" class="cu-form-regla cu-form-cat">${campo('Nueva categoría', '<input name="nombre" required maxlength="60" placeholder="Ej.: Uniformes">')}${campo('Va a la cuenta', `<select name="cuenta">${opciones('5199')}</select>`)}<button class="btn btn--tinta">${I.mas} Agregar</button></form></section>`;
}

/** Una vista dentro de otra: su título pasa a subtítulo. */
export const dentro = html => html.replace('<div class="cab-vista">', '<div class="cab-vista cab-vista--sub">').replace(/<h1>([\s\S]*?)<\/h1>/, '<h2>$1</h2>');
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
  if (!tabs.some(([id]) => id === ajustesTab)) fijar.ajustesTab(tabs[0][0]);
  const panel = { plan: panelPlan, contador: db.permite('equipo') ? V.contador : () => bloqueado('equipo'), conexiones: V.conexiones, seguridad: V.seguridad, apariencia: panelApariencia, datos: panelDatos }[ajustesTab];
  return `<div class="cab-vista"><div><h1>Ajustes</h1><p>Tu contador, las conexiones con tus otros sistemas y la seguridad de tu cuenta.</p></div></div>
    <div class="cu-barra-libros"><div class="seg cu-tabs" role="tablist">${tabs.map(([id, t]) => `<button type="button" role="tab" data-ajustes="${id}" aria-selected="${ajustesTab === id}">${t}</button>`).join('')}</div></div>${dentro(panel())}`;
};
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
  const clave = !db.enModoReal() ? '<p class="tenue">Con tu cuenta puedes cambiarla. En la demostración no.</p>'
    : `<p class="tenue">Si entras con Google, aquí puedes ponerte una para entrar también con tu correo.</p>
      <form id="form-clave-nueva" class="cu-clave"><input type="text" name="username" autocomplete="username" value="${esc(db.correoUsuario() ?? '')}" hidden>
        ${campo('Contraseña nueva', '<input type="password" name="clave" required minlength="8" autocomplete="new-password">')}
        ${campo('Escríbela otra vez', '<input type="password" name="repetida" required minlength="8" autocomplete="new-password">')}
        <button class="btn btn--tinta">Guardar contraseña</button></form>`;
  return `<div class="cab-vista"><div><h1>Seguridad</h1><p>Aquí está el dinero de tu negocio. Así lo cuidamos.</p></div></div>
    <section class="caja cu-caja"><h3>Contraseña</h3>${clave}</section>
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
// ------------------------------------------------------------------ tu plan y cómo pagarlo (función cuadre-plan)
let usoPlan = null;
function cargarPlan() {
  if (planCargando) return; planCargando = true;
  const n = db.idNegocio();   // la respuesta de un negocio no se pinta en otro
  db.preguntasUsadas().then(u => { if (n !== db.idNegocio()) return; usoPlan = u; if (u) render(); });
  db.cobro('estado').then(r => { if (n !== db.idNegocio()) return; planInfo = r; planCargando = false; if (r?.es_admin && !r.admin_sin_dos_pasos) { db.cobro('admin_lista').then(a => { planAdmin = a?.pagos ?? []; render(); }); db.cobro('admin_embudo').then(e => { planEmbudo = e?.ok ? e : null; render(); }); db.cobro('admin_errores').then(e => { planErrores = e?.errores ?? []; render(); }); } render(); });
}
const fechaPlan = f => new Date(f).toLocaleDateString('es-PA', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Panama' });
// lo que se lee en cada tarjeta: para quién es y qué suma sobre el plan anterior (los cupos salen de planes.js)
const PLAN_TARJETA = {
  esencial: { para: 'Para llevar tus ventas, gastos y banco en orden.', lista: ['Ventas y gastos', 'Banco que cuadra solo', 'ITBMS del mes', 'Libros y estados financieros', 'La IA lee tus facturas', 'Asistente con IA básica'] },
  negocio: { para: 'Para llevar toda la contabilidad con tu contador.', desde: 'Todo lo de Esencial, y además:', lista: ['Planilla de Panamá', 'Inventario', 'Proveedores y clientes a crédito', 'Acceso para tu contador y roles', 'Asistente con IA intermedia'] },
  completo: { para: 'Con la IA más avanzada y todo armado desde el inicio.', desde: 'Todo lo de Negocio, y además:', lista: ['Asistente con la IA más avanzada', 'Te dejamos armados los saldos iniciales, el banco y el correo'] },
};
function tarjetasPlanes(info) {
  // los precios los manda el servidor (los mismos de js/planes.js); si no llegan, los de aquí
  const P = info?.planes || Object.fromEntries(Object.entries(PLANES).map(([k, x]) => [k, { nombre: x.nombre, precio: x.precio }]));
  const demo = !db.enModoReal();
  return `<div class="cu-planes">${Object.entries(P).map(([k, x]) => {
    const t = PLAN_TARJETA[k], ia = PLANES[k]?.ia, actual = db.plan() === k && db.habilitado(), elegido = !demo && planElegido === k;
    const marca = actual ? '<em class="cu-plan__marca cu-plan__marca--tuyo">Tu plan</em>' : k === 'negocio' ? '<em class="cu-plan__marca">Recomendado</em>' : '';
    const accion = demo ? (actual ? 'Así ves la app ahora' : `Ver la app como ${esc(x.nombre)}`) : elegido ? 'Elegido · paga abajo' : actual ? 'Renovar' : `Elegir ${esc(x.nombre)}`;
    return `<button type="button" class="cu-plan${elegido ? ' elegido' : ''}${actual ? ' actual' : ''}" data-elegir-plan="${k}">
    <span class="cu-plan__cab"><b>${esc(x.nombre)}</b>${marca}</span>
    <span class="cu-plan__para">${t?.para ?? ''}</span>
    <span class="cu-plan__precio">$${Number.isInteger(x.precio) ? x.precio : x.precio.toFixed(2)}<small>/mes</small></span>
    ${ia ? `<span class="cu-plan__cupos"><span><b>${ia.documentosMes}</b>documentos leídos al mes</span><span><b>${ia.preguntasMes}</b>preguntas al asistente al mes</span></span>` : ''}
    <span class="cu-plan__lista">${t?.desde ? `<span class="cu-plan__desde">${t.desde}</span>` : ''}${(t?.lista ?? []).map(l => `<span class="cu-plan__li">${l}</span>`).join('')}</span>
    <span class="cu-plan__accion">${accion}</span></button>`;
  }).join('')}</div>`;
}
/** Lo gastado del mes contra lo que trae el plan, en dos barras (avisa desde el 80 %). */
function consumoPlan(plan, uso, ejemplo = false) {
  const ia = PLANES[plan]?.ia; if (!ia || !uso) return '';
  const barra = (titulo, va, tope) => {
    const v = Math.min(1, va / tope), nivel = v >= 1 ? ' cu-uso__c--lleno' : v >= .8 ? ' cu-uso__c--poco' : '';
    return `<div class="cu-uso__c${nivel}"><span>${titulo}</span><p><b>${va}</b> de ${tope}</p><i style="--v:${v.toFixed(3)}"></i><small>${va >= tope ? 'Se acabaron por este mes' : `Quedan ${tope - va}`}</small></div>`;
  };
  const [a, m] = hoy().split('-').map(Number), vuelve = new Date(a, m, 1).toLocaleDateString('es-PA', { month: 'long' });
  return `<div class="cu-uso"><p class="cu-uso__t"><b>Lo que llevas este mes</b><span>${ejemplo ? 'Cifras de ejemplo · ' : ''}Se renueva el 1 de ${vuelve}</span></p>
    <div class="cu-uso__g">${uso.documentos == null ? '' : barra('Documentos leídos', uso.documentos, ia.documentosMes)}${barra('Preguntas al asistente', uso.mes, ia.preguntasMes)}</div></div>`;
}
function panelPlan() {
  if (!db.enModoReal()) return `<section class="caja cu-caja"><h3>Tu plan</h3><p class="tenue">En la demostración, toca un plan para ver la app como la vería. Con tu cuenta, aquí lo eliges y lo pagas con tarjeta o Yappy.</p>${consumoPlan(db.plan(), { documentos: 86, mes: 34 }, true)}${tarjetasPlanes(null)}</section>`;
  if (!planInfo) { cargarPlan(); return '<section class="caja cu-caja"><p class="tenue">Cargando tu plan…</p></section>'; }
  if (planInfo.error) return `<section class="caja cu-caja"><p class="rojo">${esc(planInfo.error)}</p></section>`;
  const i = planInfo, P = i.planes;
  const estado = i.plan ? `<p>Tienes el plan <b>${esc(P[i.plan]?.nombre ?? i.plan)}</b>${i.pagado_hasta ? `, pagado hasta el <b>${fechaPlan(i.pagado_hasta)}</b>${i.habilitado ? '' : ' <span class="rojo">(venció)</span>'}` : ' (sin vencimiento)'}.</p>` : '<p>Todavía no tienes un plan de Enlaza Cuentas.</p>';
  const monto = planElegido ? (P[planElegido].precio * planMeses).toFixed(2) : '';
  const mio = { cuadre_plan: i.plan, cuadre_pagado_hasta: i.pagado_hasta, cuadre_prueba_hasta: i.prueba_hasta };
  const noVence = 'prueba_hasta' in i && sinVencimiento(mio);
  let queda = '';
  if (planElegido && !noVence) {
    const q = calcularPlan(mio, planElegido, planMeses);
    queda = `<p class="cu-queda">Quedará activo <b>${esc(P[planElegido].nombre)}</b> hasta el <b>${fechaPlan(q.hasta)}</b>.${q.convertidos ? ` Lo que te queda pagado de ${esc(P[i.plan]?.nombre ?? i.plan)} pasa a ser ${plural(q.convertidos, 'día', 'días')} de ${esc(P[planElegido].nombre)} (según el precio de cada plan).` : ''}</p>`;
  }
  const pagar = !i.es_dueno ? '<p class="tenue">El plan lo paga el dueño del negocio.</p>'
    : noVence ? `<p class="tenue">Tu plan no vence: no tienes que pagar. Si quieres cambiarlo, <a href="https://wa.me/${WA_ENLAZA}" target="_blank" rel="noopener">escríbenos</a>.</p>`
    : !i.venta_abierta ? `<p class="tenue">Enlaza Cuentas abre muy pronto para todos. <a href="https://wa.me/${WA_ENLAZA}" target="_blank" rel="noopener">Escríbenos</a> y te avisamos.</p>`
    : !planElegido ? '<p class="tenue">Toca un plan para pagarlo.</p>'
    : `${queda}<div class="cu-pagar"><label>Meses <select id="plan-meses">${[1, 3, 6, 12].map(m => `<option value="${m}"${planMeses === m ? ' selected' : ''}>${m}</option>`).join('')}</select></label>
       <span>Total <b>$${monto}</b></span>
       ${i.en_linea ? `<button type="button" class="btn btn--tinta" data-pagar-con="tarjeta">Pagar con tarjeta</button>` : `<button type="button" class="btn btn--suave" disabled title="Muy pronto">Pagar con tarjeta · muy pronto</button>`}
       ${i.en_linea && !i.yappy_boton ? `<button type="button" class="btn btn--suave" data-pagar-con="yappy">Pagar con Yappy</button>` : ''}</div>
       ${i.yappy_boton ? `<div class="cu-yappy" id="yappy-directo"><p><b>Pagar con Yappy:</b> escribe tu número y toca el botón. Te llega la solicitud al celular por <b>$${monto}</b>.</p>
         <div class="cu-yappy__fila"><label class="campo">Tu número de Yappy <input id="yappy-cel" inputmode="numeric" autocomplete="tel-national" maxlength="14" placeholder="6000-0000" value="${esc(celularYappy)}"></label>
         <div class="cu-yappy__boton"><btn-yappy theme="blue" rounded="true"></btn-yappy></div></div>
         <p class="tenue">Confírmala en tu app de Yappy (tienes 5 minutos) y tu plan se activa solo.</p></div>`
       : i.en_linea ? '' : `<div class="cu-yappy"><p><b>Pagar con Yappy:</b> ${i.cobro?.yappy ? `envía $${monto} a <b>${esc(i.cobro.yappy)}</b>${i.cobro.nota ? ` (${esc(i.cobro.nota)})` : ''}` : `pídenos los datos por <a href="https://wa.me/${WA_ENLAZA}" target="_blank" rel="noopener">WhatsApp</a>`} y avísanos aquí:</p>
         <form id="ya-pague" class="cu-ya-pague"><input name="referencia" maxlength="120" placeholder="N.º de operación o a nombre de quién salió" required><button class="btn btn--tinta">Ya pagué</button></form></div>`}`;
  const pagos = (i.pagos || []).length ? `<h4>Tus pagos</h4><ul class="cu-pagos">${i.pagos.map(x => `<li><span>${fechaCorta(x.creado.slice(0, 10))} · ${esc(P[x.plan]?.nombre ?? x.plan)}${x.meses > 1 ? ` · ${x.meses} meses` : ''}</span><b>$${Number(x.monto).toFixed(2)}</b><em class="cu-pago cu-pago--${x.estado}">${{ por_confirmar: 'Por confirmar', confirmado: 'Confirmado', rechazado: 'Rechazado', fallido: 'No se completó' }[x.estado] ?? x.estado}</em>${x.nota_admin ? `<small class="tenue">${esc(x.nota_admin)}</small>` : ''}</li>`).join('')}</ul>` : '';
  const adm = i.es_admin && i.admin_sin_dos_pasos ? '<section class="caja cu-caja"><h3>Pagos de Cuentas (administración)</h3><p>Para ver y confirmar pagos, activa la verificación en dos pasos en <b>Ajustes › Seguridad</b> y vuelve a entrar.</p></section>' : i.es_admin && planAdmin ? `<section class="caja cu-caja"><h3>Pagos de Cuentas (administración)</h3>${planAdmin.length ? `<ul class="cu-pagos">${planAdmin.map(x => `<li><span><b>${esc(x.negocios?.nombre ?? '')}</b> · ${esc(x.plan)}${x.meses > 1 ? ` · ${x.meses} m` : ''} · ${esc(x.metodo)}${x.referencia ? ` · ${esc(x.referencia)}` : ''}${x.quedaria && x.estado === 'por_confirmar' ? `<small class="tenue cu-quedaria">${x.quedaria.hasta ? `Al confirmar: ${esc(P[x.quedaria.plan]?.nombre ?? x.quedaria.plan)} hasta el ${fechaPlan(x.quedaria.hasta)}${x.quedaria.convertidos ? ` (incluye ${x.quedaria.convertidos} días convertidos)` : ''}` : 'Su plan no vence: confirmar no le cambia nada.'}</small>` : ''}</span><b>$${Number(x.monto).toFixed(2)}</b>${x.estado === 'por_confirmar' ? `<span><button type="button" class="btn btn--tinta btn--mini" data-admin-pago="confirmar" data-id="${esc(x.id)}">Confirmar</button> <button type="button" class="btn btn--suave btn--mini" data-admin-pago="rechazar" data-id="${esc(x.id)}">Rechazar</button></span>` : `<em class="cu-pago cu-pago--${x.estado}">${{ confirmado: 'Confirmado', rechazado: 'Rechazado', fallido: 'No se completó', en_proceso: 'En proceso' }[x.estado] ?? esc(x.estado)}</em>`}</li>`).join('')}</ul>` : '<p class="tenue">No hay pagos.</p>'}</section>` : '';
  const E = i.es_admin && planEmbudo ? planEmbudo : null;
  const emb = E ? `<section class="caja cu-caja"><h3>Quién está entrando (últimos 90 días)</h3>
    <div class="cu-embudo">${[['Llenaron la bienvenida', E.embudo.bienvenida], ['Registraron algo', E.embudo.registraron], ['Pagaron', E.embudo.pagaron]].map(([t, v], k) => `<div><b>${v}</b><span>${t}</span>${k && E.embudo.bienvenida ? `<small>${Math.round(v / E.embudo.bienvenida * 100)} %</small>` : ''}</div>`).join('')}</div>
    ${E.filas.length ? `<ul class="cu-pagos">${E.filas.map(f => `<li><span><b>${esc(f.negocio)}</b> · ${esc(f.nombre)} · ${esc(f.pais)}${f.tipo ? ` · ${esc(f.tipo)}` : ''}${f.como ? ` · nos conoció por ${esc(f.como)}` : ''}${f.telefono ? ` · ${esc(f.telefono)}` : ''}</span><small class="tenue">${fechaCorta(f.creado.slice(0, 10))}</small><em class="cu-pago cu-pago--${f.pago ? 'confirmado' : f.registros ? 'por_confirmar' : 'rechazado'}">${f.pago ? 'Pagó' : f.registros ? `${f.registros} registros` : 'Sin registrar nada'}</em></li>`).join('')}</ul>` : '<p class="tenue">Todavía nadie ha llenado la bienvenida.</p>'}</section>` : '';
  // errores del navegador que reportó la app (migración 037): para saber qué le falló a quién, sin pedírselo
  const err = i.es_admin && planErrores ? `<section class="caja cu-caja"><h3>Errores en la app (últimos ${planErrores.length})</h3>${planErrores.length ? `<ul class="cu-pagos">${planErrores.map(x => `<li><span><b>${esc(x.negocios?.nombre ?? 'sin negocio')}</b> · ${esc(x.ruta)} · ${esc(x.mensaje)}</span><small class="tenue" title="${esc(x.navegador)}">${fechaCorta(x.creado.slice(0, 10))} · v${esc(x.version || '?')}</small></li>`).join('')}</ul>` : '<p class="tenue">Ninguno reportado. Qué bueno.</p>'}</section>` : '';
  return `<section class="caja cu-caja"><h3>Tu plan</h3>${estado}${consumoPlan(i.plan, usoPlan)}${tarjetasPlanes(i)}${pagar}${pagos}</section>${adm}${emb}${err}`;
}
/** El botón oficial de Yappy (su script solo se carga en esta pantalla). Él avisa del clic y aquí se crea la orden. */
function montarYappy(boton, script) {
  if (!document.querySelector('script[data-yappy]')) {
    const s = document.createElement('script'); s.type = 'module'; s.src = script; s.dataset.yappy = '1';
    s.onerror = () => { s.remove(); aviso('No se pudo cargar el botón de Yappy. Revisa tu conexión y vuelve a abrir esta pantalla.', true); };
    document.head.append(s);
  }
  boton.addEventListener('eventClick', async () => {
    // el botón oficial se desactiva DESPUÉS de avisar del clic: se le deja terminar antes de responder
    await new Promise(ok => setTimeout(ok));
    // y no se vuelve a activar solo: si el cobro no arranca, se pinta uno nuevo
    const noArranco = texto => { render(); aviso(texto, true); };
    const celular = celularYappy.replace(/\D/g, '').replace(/^507(?=\d{8}$)/, '');
    if (!/^6\d{7}$/.test(celular)) { noArranco('Escribe tu número de Yappy: 8 dígitos y empieza con 6.'); return $('#yappy-cel')?.focus(); }
    const r = await db.cobro('yappy_crear', { plan: planElegido, meses: planMeses, celular });
    if (r?.error || !r?.pago) return noArranco(r?.error || 'No se pudo empezar el pago con Yappy.');
    ordenYappy = r.orden;
    boton.eventPayment(r.pago);
    esperarYappy(r.orden);
  });
  boton.addEventListener('eventSuccess', () => esperarYappy(ordenYappy));
  // puede venir de un fallo al escuchar la respuesta: no se puede asegurar que no se cobró
  boton.addEventListener('eventError', () => { render(); aviso('Yappy no terminó la solicitud. Si la aprobaste en tu app, tu plan se activa solo; si no, puedes intentarlo otra vez.', true); });
}
/** Se le pregunta al servidor hasta que llegue el aviso de Yappy (la solicitud vive 5 minutos). */
async function esperarYappy(orden) {
  if (!orden || esperandoYappy === orden) return;
  esperandoYappy = orden;
  const negocio = db.idNegocio(), limite = Date.now() + 6 * 60e3;
  let r = null;
  while (Date.now() < limite && esperandoYappy === orden) {
    await new Promise(ok => setTimeout(ok, 4000));
    r = await db.cobro('yappy_estado', { orden });
    if (r?.estado === 'confirmado' || r?.estado === 'fallido') break;
  }
  if (esperandoYappy !== orden || negocio !== db.idNegocio()) return;   // empezó otro intento o cambió de negocio
  esperandoYappy = null;
  if (r?.estado === 'confirmado') { await db.recargarNegocio(); planElegido = ''; aviso('¡Pago recibido! Tu plan quedó activo.'); }
  else if (r?.estado === 'fallido') aviso('El pago por Yappy no se completó. No se te cobró; puedes intentarlo otra vez.', true);
  else aviso('Yappy todavía no confirma tu pago. Si lo aprobaste, tu plan se activa solo en unos minutos y te llega un correo.', true);
  planInfo = null; render();
}
/** Sin plan activo: en vez de la app, la pantalla para elegir y pagar el plan. */
export function pantallaSinPlan() {
  return `<div class="cab-vista"><div><h1>Activa Enlaza Cuentas</h1><p>Elige tu plan para empezar. Todo lo que registres queda guardado aunque cambies de plan.</p></div></div>${panelPlan()}`;
}
export async function volverDePago() {
  const orden = new URLSearchParams(location.search).get('pago');
  if (!orden || !db.enModoReal()) return;
  history.replaceState(null, '', location.pathname + '#/ajustes'); fijar.ajustesTab('plan');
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
    { ruta: 'resumen', sel: '.cu-hacer', titulo: 'Lo que tienes que hacer', texto: 'Documentos por revisar, pagos que vencen, el banco por cuadrar… Toca cualquiera y te lleva directo al lugar.' },
    ver && { ruta: 'resumen', sel: '.cu-plata', titulo: 'Tu dinero hoy', texto: 'Lo que tienes en caja y banco, menos lo que debes y el ITBMS por pagar: lo que de verdad te queda libre.' },
    { sel: '.lado .cu-registrar', titulo: 'Registrar', texto: 'Desde cualquier pantalla: una venta, un gasto, un documento o un pago.' },
    { sel: '.lado__nav a[href="#/bandeja"]', titulo: 'La Bandeja', texto: 'Sube o reenvía tus facturas, extractos y comprobantes. La IA los lee y dice dónde van. Lo del correo espera tu visto bueno; lo que subes y está claro se registra solo.' },
    { sel: '.lado__nav a[href="#/ventas"]', titulo: 'Ventas y gastos', texto: 'Todo lo que entra y sale. Registras a mano, importas un Excel o dejas que la Bandeja lo haga por ti.' },
    ver && { sel: '.lado__nav a[href="#/banco"]', titulo: 'El banco', texto: 'Sube el extracto del mes y cada movimiento se cuadra solo con tus ventas, gastos y pagos.' },
    ver && { sel: '.lado__nav a[href="#/libros"]', titulo: 'Para tu contador', texto: 'Libros, estados financieros y el cierre del mes, listos para revisar con tu contador.' },
    { ruta: 'resumen', sel: '#exportar', titulo: 'Excel del mes', texto: 'Un toque y descargas ventas, gastos y banco del mes, con la plantilla de Enlaza, para llevárselo a tu contador.' },
    { sel: '.cu-asis-boton', titulo: 'Tu asistente con IA', texto: 'Pregúntale «¿cómo voy este mes?» o pídele que registre un gasto. Siempre te pregunta antes de guardar algo.' },
    { sel: '.lado [data-campana]', titulo: 'Avisos', texto: 'Aquí te avisamos lo que llega y lo que necesita tu atención.' },
    { sel: '.lado__nav a[href="#/ajustes"]', titulo: 'Ajustes', texto: 'Tu plan, tu contador y tu equipo, el correo de facturas, la seguridad y el modo oscuro.' },
    { ruta: 'resumen', titulo: '¡Listo para empezar!', texto: 'Sigue los pasos de «Empieza aquí» en el Resumen. Si te pierdes, vuelve a ver este recorrido con «Ver el recorrido» en el menú.' },
  ].filter(Boolean);
}
export function abrirRecorrido() {
  fijar.menuAbierto(false); fijar.campanaAbierta(false);
  iniciarRecorrido(pasosRecorrido(), {
    ir: r => { location.hash = '#/' + r; },
    alTerminar: () => { try { localStorage.setItem(RECORRIDO_VISTO, '1'); } catch (_) {} },
  });
}
/** La primera vez que entra (con la app lista y su plan activo), el recorrido arranca solo. */
export function recorridoPrimeraVez() {
  let visto = true; try { visto = localStorage.getItem(RECORRIDO_VISTO) === '1'; } catch (_) {}
  if (visto || recorridoAbierto() || !db.listo() || !db.habilitado() || rutaActual() !== 'resumen') return;
  try { localStorage.setItem(RECORRIDO_VISTO, '1'); } catch (_) {}
  setTimeout(abrirRecorrido, 600);
}


/** Los eventos de esta vista (v = el contenedor #vista, o null si no hay vista). */
export function enlazarAjustes(v) {
  $('#descargar-json')?.addEventListener('click', descargarJson);
  $('#resumen-semanal')?.addEventListener('change', e => { db.ponerResumenSemanal(e.target.checked); aviso(e.target.checked ? 'Te llegará el resumen cada lunes.' : 'Listo: ya no te mandaremos el resumen.'); });
  $('#descargar-excel')?.addEventListener('click', descargarExcel);
  if (rutaActual() === 'ajustes' && db.enModoReal() && !cargoEquipo) { cargoEquipo = true; db.cargarEquipo().then(() => { if (rutaActual() === 'ajustes') render(); }); }
  if (!v) return;
  $$('[data-elegir-plan]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.elegirPlan;
    if (db.enModoReal()) planElegido = k; else if (k !== db.plan()) { db.verPlanDemo(k); aviso(`Ahora ves Enlaza Cuentas con el plan ${PLANES[k].nombre}.`); }
    render();
  }));
  $('#plan-meses')?.addEventListener('change', e => { planMeses = Number(e.target.value) || 1; render(); });
  $('#form-clave-nueva')?.addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target, d = Object.fromEntries(new FormData(f));
    if (d.clave !== d.repetida) return aviso('Las dos contraseñas no son iguales.', true);
    const boton = $('button', f); boton.disabled = true;
    const er = await db.ponerClaveNueva(String(d.clave)); boton.disabled = false;
    if (er) return aviso(er, true); f.reset(); aviso('Listo: ya quedó tu contraseña nueva.');
  });
  $$('[data-pagar-con]').forEach(b => b.addEventListener('click', async () => {
    b.disabled = true; const r = await db.cobro('pagar_en_linea', { plan: planElegido, meses: planMeses, metodo: b.dataset.pagarCon });
    if (r?.url) { location.href = r.url; return; }
    b.disabled = false; aviso(r?.error || 'No se pudo abrir la página de pago.', true);
  }));
  $('#yappy-cel')?.addEventListener('input', e => { celularYappy = e.target.value; });
  const botonYappy = $('#yappy-directo btn-yappy');
  if (botonYappy && planInfo?.yappy_boton) montarYappy(botonYappy, planInfo.yappy_boton);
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
  $('#form-categoria')?.addEventListener('submit', e => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)); if (db.categorias().some(c => c.toLowerCase() === String(d.nombre ?? '').trim().toLowerCase())) return aviso('Ya tienes esa categoría: cambia su cuenta en la lista.', true); const r = db.guardarCategoria(d); if (r.error) return aviso(r.error, true); render(); aviso('Categoría agregada'); });
  v.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
    if (d.temaOpcion) { window.cuadreTema?.poner(d.temaOpcion); render(); return aviso(d.temaOpcion === 'oscuro' ? 'Modo oscuro activado' : d.temaOpcion === 'claro' ? 'Modo claro activado' : 'Enlaza Cuentas seguirá el tema de tu sistema'); }
    if (d.ajustes) { fijar.ajustesTab(d.ajustes); return render(); }
    if (d.filtroHist !== undefined) { filtroHist = d.filtroHist; return render(); }
    if (d.activarDosPasos !== undefined) return activarDosPasos();
    if (d.quitarDosPasos) return dialogo('Quitar la verificación en dos pasos', '<p>Tu cuenta quedará protegida solo con la contraseña. No te lo recomendamos.</p>', () => { db.quitarDosPasos(d.quitarDosPasos).then(e => { if (e) return aviso(e, true); estadoDosPasos = null; render(); aviso('Verificación en dos pasos quitada'); }); }, 'Quitar');
  });
  v.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.catCuenta) { const r = db.guardarCategoria({ nombre: t.dataset.catCuenta, cuenta: t.value }); render(); return aviso(r.error || `«${t.dataset.catCuenta}» va ahora a la cuenta ${t.value}`, !!r.error); }
  });
}
