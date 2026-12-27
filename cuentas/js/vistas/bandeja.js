// Bandeja automática de facturas y el correo de facturas.
import * as db from '../datos.js?v=a362364d';
import * as C from '../contabilidad.js?v=4d2ad3a8';
import { I } from '../iconos.js?v=08f49dad';
import { NOMBRE_SECCION } from '../destino.js?v=df613498';
import { MAX_ARCHIVOS, desempacar, esTablaArchivo, leerArchivoBot } from '../archivo.js?v=6e23dede';
import { rutaDe } from './campana.js?v=83de01f6';
import { alCambiarDeNegocio, $, $$, FORMA, V, aviso, cabecera, campo, dialogo, dinero, esc, fechaCorta, fijar, hoyMes, mes, mesSolo, moverMes, plural, render } from './comun.js?v=05028c2e';
import { camposGasto, conItbms, hoy, procesar, validar, zona } from './movimientos.js?v=e7ef08ad';

// ------------------------------------------------------------------ bandeja automática de facturas
export const haceCuanto = f => { const m = Math.round((Date.now() - new Date(f)) / 60000); return m < 1 ? 'ahora' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : fechaCorta(f); };
const deDonde = b => b.origen === 'correo' ? `${I.correo} Por correo${b.remitente ? ` de ${esc(b.remitente)}` : ''}` : `${I.hoja} Subida${b.remitente ? ` por ${esc(b.remitente)}` : ''}`;
const AVISO_CLASE = { repetida: 'cu-av--rojo', mes_cerrado: 'cu-av--rojo', cambio: 'cu-av--ambar', nuevo: 'cu-av--azul', sin_fecha: 'cu-av--ambar', fecha_rara: 'cu-av--ambar', itbms: 'cu-av--ambar', sin_ia: 'cu-av--ambar', sin_ruc: 'cu-av--gris', banco: 'cu-av--verde' };
/** Una factura de compra en una fila: qué es, cuánto, qué hay que mirar y qué hacer. */
function tarjetaRevisar(b) {
  if (b.tipo && b.tipo !== 'factura_compra') return tarjetaDoc(b);
  const g = b.gasto, repetida = b.avisos.some(a => a.tipo === 'repetida'), rara = b.avisos.some(a => a.tipo === 'fecha_rara');
  const avisos = b.avisos.map(a => `<li class="cu-av ${AVISO_CLASE[a.tipo] || 'cu-av--gris'}">${a.tipo === 'banco' ? I.check : a.grave ? I.alerta : I.info}<span>${esc(a.texto)}</span></li>`).join('');
  const principal = repetida ? `<button type="button" class="btn btn--tinta btn--mini" data-descartar="${b.id}">Descartar: es repetida</button>`
    : g && !rara ? `<button type="button" class="btn btn--tinta btn--mini" data-aprobar="${b.id}">${I.check} Registrar</button>` : '';
  const corregir = rara && !repetida ? 'Corregir la fecha y registrar' : repetida ? 'Comparar y corregir' : g ? 'Revisar y corregir' : 'Registrar a mano';
  const ver = b.ruta ? `<button type="button" class="enlace-btn" data-ver-archivo="${b.id}">Ver factura</button>` : '';
  return `<article class="caja cu-doc cu-doc--fila">
    <div class="cu-doc__que"><b>${esc(g ? g.proveedor || 'Sin proveedor' : b.archivo || b.asunto || 'Documento')}</b>
      <small>${g ? `Factura de compra · ${g.fecha ? fechaCorta(g.fecha) : '<span class="ambar">sin fecha</span>'} · ${esc(g.categoria || 'Otros')}${g.concepto ? ` · ${esc(g.concepto)}` : ''}` : 'Sin leer todavía'}</small>
      <small class="cu-doc__de">${deDonde(b)} · ${haceCuanto(b.recibido)} ${ver}</small></div>
    <div class="cu-doc__cuanto">${g ? `<b>${dinero(g.monto)}</b><small>ITBMS ${dinero(g.itbms || 0)}</small>` : '<small>Sin monto</small>'}</div>
    ${avisos ? `<ul class="cu-avisos">${avisos}</ul>` : `<ul class="cu-avisos"><li class="cu-av cu-av--verde">${I.check}<span>Datos completos: solo confirma.</span></li></ul>`}
    <footer>${principal}<button type="button" class="btn btn--mini btn--suave" data-corregir="${b.id}">${I.lapiz} ${corregir}</button>
      ${repetida ? `<button type="button" class="enlace-btn" data-aprobar="${b.id}">Registrar igual</button>` : `<button type="button" class="enlace-btn" data-descartar="${b.id}">Descartar</button>`}</footer></article>`;
}
const TIPO_DOC = { extracto_banco: 'Extracto del banco', factura_venta: 'Factura de venta', pago_cliente: 'Pago de un cliente', pago_proveedor: 'Pago a un proveedor', nota_credito: 'Nota de crédito de un proveedor', planilla: 'Documento de planilla', otro: 'Documento' };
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
    cuerpo = `<p><b>${esc(v.cliente || 'Sin cliente')}</b> · ${v.fecha ? fechaCorta(v.fecha) : 'sin fecha'} · ${esc(v.forma === 'credito' ? `a crédito${v.vence ? `, vence ${fechaCorta(v.vence)}` : ''}` : FORMA[v.forma] || 'Otro')}${v.concepto ? ` · ${esc(v.concepto)}` : ''}${v.numero_factura ? ` · Factura ${esc(v.numero_factura)}` : ''}</p>`;
    boton = `<button type="button" class="btn btn--tinta" data-aprobar-doc="${b.id}">${I.check} Registrar en Ventas</button>`;
  } else if (b.tipo === 'pago_cliente') {
    const p = d.pago ?? {}, abiertas = db.porCobrar(), cand = (d.candidatas?.length ? abiertas.filter(x => d.candidatas.includes(x.venta.id)) : abiertas);
    cuerpo = `<p><b>${esc(p.cliente || 'Un cliente')}</b> pagó <b>${dinero(p.monto)}</b>${p.fecha ? ` el ${fechaCorta(p.fecha)}` : ''}${p.referencia ? ` · ref. ${esc(p.referencia)}` : ''}</p>
      ${cand.length ? campo('¿Qué factura paga?', `<select data-doc-k="venta_id">${cand.map(x => opt(x.venta.id, `${x.venta.cliente} · ${x.venta.numero_factura || fechaCorta(x.venta.fecha)} · debe ${dinero(x.saldo)}`, x.venta.id === d.venta_id)).join('')}</select>`) : '<p class="ambar">No hay ventas a crédito pendientes.</p>'}`;
    boton = cand.length ? `<button type="button" class="btn btn--tinta" data-aprobar-doc="${b.id}">${I.check} Cobrar</button>` : '';
  } else if (b.tipo === 'pago_proveedor') {
    const p = d.pago ?? {}, abiertas = db.porPagar(), cand = (d.candidatas?.length ? abiertas.filter(x => d.candidatas.includes(x.gasto.id)) : abiertas);
    cuerpo = `<p>Le pagaste <b>${dinero(p.monto)}</b> a <b>${esc(p.proveedor || 'un proveedor')}</b>${p.fecha ? ` el ${fechaCorta(p.fecha)}` : ''}${p.referencia ? ` · ref. ${esc(p.referencia)}` : ''}</p>
      ${cand.length ? campo('¿Qué factura pagaste?', `<select data-doc-k="gasto_id">${cand.map(x => opt(x.gasto.id, `${x.gasto.proveedor} · ${x.gasto.numero_factura || fechaCorta(x.gasto.fecha)} · debes ${dinero(x.saldo)}`, x.gasto.id === d.gasto_id)).join('')}</select>`) : '<p class="ambar">No hay facturas por pagar. Sube primero la factura de esa compra.</p>'}`;
    boton = cand.length ? `<button type="button" class="btn btn--tinta" data-aprobar-doc="${b.id}">${I.check} Aplicar el pago</button>` : '';
  } else if (b.tipo === 'nota_credito') {
    const x = d.nota ?? {}, F = db.gastos().filter(g => d.candidatas?.length ? d.candidatas.includes(g.id) : true).slice(-40).reverse();
    cuerpo = `<p><b>${esc(x.proveedor || 'Un proveedor')}</b> · nota ${esc(x.numero || '')} por <b>${dinero(x.monto)}</b>${x.motivo ? ` · ${esc(x.motivo)}` : ''}</p>
      <div class="cu-dos">${campo('¿A qué factura?', `<select data-doc-k="ref_id">${F.map(g => opt(g.id, `${g.proveedor} · ${g.numero_factura || fechaCorta(g.fecha)} · ${dinero(g.monto)}`, g.id === d.ref_id)).join('')}</select>`)}
      ${campo('¿Cómo se aplica?', `<select data-doc-k="forma">${[['credito', 'Baja lo que le debo'], ['transferencia', 'Me devolvieron por transferencia'], ['efectivo', 'Me devolvieron en efectivo']].map(([v, t]) => opt(v, t, v === (d.forma || 'credito'))).join('')}</select>`)}</div>`;
    boton = F.length ? `<button type="button" class="btn btn--tinta" data-aprobar-doc="${b.id}">${I.check} Aplicar la nota</button>` : '';
  } else if (b.tipo === 'planilla') {
    boton = `<a class="btn btn--suave" href="#/planilla">Ver la planilla</a><button type="button" class="btn btn--tinta" data-guardar-doc="${b.id}">${I.check} Ya lo revisé</button>`;
  } else boton = `<button type="button" class="btn btn--suave" data-guardar-doc="${b.id}">Guardarlo</button>`;
  // banco, cobros, pagos y notas de crédito los aplica quien lleva la contabilidad (la base tampoco deja)
  if (!db.permisos().contabilidad && ['extracto_banco', 'pago_cliente', 'pago_proveedor', 'nota_credito'].includes(b.tipo)) { cuerpo = '<p class="tenue">Esto lo aplica el dueño o el contador.</p>'; boton = ''; }
  const n = (d.movimientos ?? []).length, monto = d.venta?.monto ?? d.pago?.monto ?? d.nota?.monto;
  const cuanto = b.tipo === 'extracto_banco' ? `<b>${n}</b><small>movimiento${n === 1 ? '' : 's'}</small>` : monto ? `<b>${dinero(monto)}</b>` : '';
  const ver = b.ruta ? `<button type="button" class="enlace-btn" data-ver-archivo="${b.id}">Ver documento</button>` : '';
  return `<article class="caja cu-doc cu-doc--fila">
    <div class="cu-doc__que"><b>${esc(TIPO_DOC[b.tipo] || 'Documento')}</b>${b.resumen ? `<small>${esc(b.resumen)}${b.destino && b.destino !== 'bandeja' ? ` · va en ${esc(NOMBRE_SECCION[b.destino])}` : ''}</small>` : ''}
      <small class="cu-doc__de">${deDonde(b)} · ${haceCuanto(b.recibido)}${b.archivo ? ` · ${esc(b.archivo)}` : ''} ${ver}</small></div>
    <div class="cu-doc__cuanto">${cuanto}</div>
    <div class="cu-doc__falta">${cuerpo}${avisos ? `<ul class="cu-avisos">${avisos}</ul>` : ''}</div>
    <footer>${boton.replace(/class="btn /g, 'class="btn btn--mini ')}<button type="button" class="enlace-btn" data-descartar="${b.id}">Descartar</button></footer></article>`;
}
/** Las facturas fijas (alquiler, luz, internet…): cuáles llegaron, cuáles faltan y cuáles están por llegar. */
export function faltanFijas() {
  const m = hoyMes(), ant = moverMes(m, -1);
  return [...(db.mesCerrado(ant) ? [] : db.fijos(ant).filter(f => f.estado === 'falta').map(f => ({ ...f, mes: ant }))), ...db.fijos(m).filter(f => f.estado === 'falta').map(f => ({ ...f, mes: m }))];
}
/** Lo que ya llegó y espera aprobación no «falta»: se dice, para no registrarlo dos veces. */
export const esperandoFija = f => f.estado !== 'llego' && db.porRevisar().some(b => b.gasto?.proveedor === f.proveedor && b.gasto?.fecha?.slice(0, 7) === f.mes);
function seccionFijas() {
  const m = hoyMes(), lista = [...faltanFijas().filter(f => f.mes !== m), ...db.fijos(m).map(f => ({ ...f, mes: m }))], ocultos = db.fijosOcultos();
  if (!lista.length && !ocultos.length) return '';
  const fila = f => {
    if (esperandoFija(f)) return `<li class="cu-fijo cu-fijo--espera"><i class="cu-fijo__ico">${I.reloj}</i><span class="cu-fijo__txt"><b>${esc(f.proveedor)}</b> <em>${dinero(f.monto)}</em><small>${esc(f.categoria || '')} · Ya llegó: está por revisar${f.mes !== m ? ` (la de ${mesSolo(f.mes)})` : ''}</small></span></li>`;
    const estado = f.estado === 'llego' ? `Llegó el ${fechaCorta(f.llego.fecha)}${f.llego.monto !== f.monto ? ` · ${dinero(f.llego.monto)}` : ''}`
      : f.estado === 'falta' ? `Falta${f.mes !== m ? ` la de ${mesSolo(f.mes)}` : ''}: suele llegar cerca del ${f.dia}` : `Suele llegar cerca del ${f.dia}`;
    const banco = f.banco ? `<span class="cu-fijo__banco">${I.check} En el banco ya salió ${dinero(-f.banco.monto)} el ${fechaCorta(f.banco.fecha)}: falta solo la factura.</span>` : '';
    const acciones = f.estado === 'llego' ? '' : `<span class="cu-acc-min"><button type="button" class="btn btn--mini ${f.estado === 'falta' ? 'btn--tinta' : 'btn--suave'}" data-registrar-fijo="${esc(f.clave)}" data-mes-fijo="${f.mes}">${I.lapiz} Registrar a mano</button><button type="button" class="btn btn--mini btn--suave" data-ocultar-fijo="${esc(f.clave)}" data-mes-fijo="${f.mes}">Ya no la pago</button></span>`;
    return `<li class="cu-fijo cu-fijo--${f.estado}"><i class="cu-fijo__ico">${f.estado === 'llego' ? I.check : f.estado === 'falta' ? I.alerta : I.reloj}</i><span class="cu-fijo__txt"><b>${esc(f.proveedor)}</b> <em>${dinero(f.monto)}</em><small>${esc(f.categoria || '')} · ${estado}</small>${banco}</span>${acciones}</li>`;
  };
  const faltan = lista.filter(f => f.estado === 'falta' && !esperandoFija(f)).length;
  const ocu = ocultos.length ? `<p class="tenue cu-fijos-ocultos">Ya no se esperan: ${ocultos.map(c => `${esc(db.nombreOculto(c))} <button type="button" class="enlace-btn" data-mostrar-fijo="${esc(c)}">volver a esperar</button>`).join(' · ')}</p>` : '';
  return `<section class="caja cu-caja"><h3>Facturas fijas de ${esc(mesSolo(m))} ${faltan ? `<span class="pill pill--aviso">${faltan === 1 ? 'Falta 1' : `Faltan ${faltan}`}</span>` : lista.length && lista.every(f => f.estado === 'llego') ? `<span class="pill pill--pagado">${I.check} Todas llegaron</span>` : ''}</h3>
    <p class="tenue">Enlaza Cuentas aprende qué facturas llegan cada mes (alquiler, luz, internet…) y te avisa si alguna no llegó.</p><ul class="cu-fijos">${lista.map(fila).join('')}</ul>${ocu}</section>`;
}
/** El código que mandó Gmail al agregar la dirección de Enlaza Cuentas como reenvío (llega solo, en vivo). */
export function codigoGmail(forma = 'guia') {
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
    <div class="dialogo__campos"><p class="tenue">Tu correo sigue igual. Solo agregas una regla que reenvía las facturas a tu dirección de Enlaza Cuentas, y llegan a la Bandeja para que las apruebes. No nos das tu contraseña.</p>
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
let bandejaTab = 'revisar', ultimaAccion = 0;
alCambiarDeNegocio(() => { bandejaTab = 'revisar'; });
V.bandeja = () => {
  const B = db.bandeja(), pend = db.porRevisar(), dir = db.direccionFacturas();
  const repetido = b => b.estado === 'descartado' && b.nota === 'Ya estaban cargados';   // lo descartó el sistema, no la persona
  const solos = B.filter(b => ['registrado', 'archivado'].includes(b.estado) || repetido(b)).slice(0, 30);
  const filasDescartadas = B.filter(b => b.estado === 'descartado' && !repetido(b)).slice(0, 20).map(b => `<li><span><b>${esc(b.gasto?.proveedor || b.archivo || b.asunto || 'Documento')}</b> ${b.gasto?.monto ? dinero(b.gasto.monto) : ''} <small>${haceCuanto(b.recibido)}</small></span><button type="button" class="btn btn--mini btn--suave" data-recuperar="${b.id}">${I.deshacer} Recuperar</button></li>`).join('');
  const fallos = B.filter(b => b.estado === 'error').slice(0, 6);
  const filasSolos = solos.map(b => (b.tipo ?? 'factura_compra') === 'factura_compra'
    ? `<li><span><b>${esc(b.gasto?.proveedor || '')}</b> ${dinero(b.gasto?.monto)} <small>${esc(b.gasto?.categoria || '')} · ${haceCuanto(b.recibido)}${b.avisos.some(a => a.tipo === 'banco') ? ' · cuadró con el banco' : ''}</small></span><span class="cu-acc-min"><a class="btn btn--mini btn--suave" href="#/gastos" data-visto="${b.id}">Ver en Gastos</a><button type="button" class="btn btn--mini btn--suave" data-deshacer="${b.id}">${I.deshacer} Deshacer</button></span></li>`
    : `<li><span>${esc(db.avisoDe(b))} <small>${haceCuanto(b.recibido)}</small></span><a class="btn btn--mini btn--suave" href="${rutaDe(b)}" data-visto="${b.id}">Ver en ${esc(NOMBRE_SECCION[b.destino] || 'Enlaza Cuentas')}</a></li>`).join('');
  const filasFallos = fallos.map(b => `<li><span><b>${esc(b.archivo || b.asunto || 'Documento')}</b> <small>${esc(b.nota)} · ${haceCuanto(b.recibido)}</small></span><span class="cu-acc-min">${b.ruta ? `<button type="button" class="btn btn--mini btn--suave" data-ver-archivo="${b.id}">Ver</button>` : ''}<button type="button" class="btn btn--mini btn--suave" data-descartar="${b.id}">Quitar</button></span></li>`).join('');

  const porRevisar = pend.length ? pend.map(tarjetaRevisar).join('')
    : `<div class="caja vacio cu-todo-bien">${I.check}<b>Nada por revisar.</b><span>Lo que llegue por correo aparece aquí para que lo apruebes; de lo que subes, solo lo dudoso.</span></div>`;
  const registrados = `<section class="caja cu-caja"><h3>Lo que llegó y dónde lo puse</h3>${filasSolos ? `<ul class="cu-solos">${filasSolos}</ul>` : '<p class="tenue">Todavía no se ha registrado nada.</p>'}</section>`;
  const malos = filasFallos ? `<section class="caja cu-caja"><h3>No eran facturas o no se pudieron leer</h3><ul class="cu-solos">${filasFallos}</ul></section>` : '';
  const descartadas = filasDescartadas ? `<section class="caja cu-caja"><h3>Lo que descartaste</h3><ul class="cu-solos">${filasDescartadas}</ul></section>` : '';
  const cuerpo = bandejaTab === 'registrados' ? registrados + descartadas
    : bandejaTab === 'todos' ? porRevisar + registrados + descartadas + malos
    : porRevisar + seccionFijas() + malos;
  const tabs = `<div class="cu-barra-libros"><div class="seg cu-tabs" role="tablist">${[['revisar', `Para revisar${pend.length ? ` (${pend.length})` : ''}`], ['registrados', 'Registrados'], ['todos', 'Todos']].map(([id, t]) => `<button type="button" role="tab" data-bandeja-tab="${id}" aria-selected="${bandejaTab === id}">${t}</button>`).join('')}</div></div>`;

  // la primera vez (todavía no ha llegado nada) la explicación sale abierta
  const como = `<details class="cu-como"${B.length ? '' : ' open'}><summary>¿Cómo funciona?</summary><ol class="cu-pasos"><li><b>Llega</b><span>por correo o la subes aquí (PDF, foto, Word o Excel)</span></li><li><b>La IA ve qué es</b><span>factura de compra o de venta, extracto del banco, pago de un cliente, nota de crédito o planilla, y lo compara con lo que ya tienes</span></li><li><b>Lo pone en su sección</b><span>lo del correo, cuando tú lo apruebas; lo que subes y está claro, solo</span></li></ol></details>`;
  const correo = dir ? `<div class="cu-entrada"><span>${I.correo} Tu correo de facturas${db.enModoReal() ? '' : ' (ejemplo)'}: <code id="dir-facturas">${esc(dir)}</code></span><button type="button" class="btn btn--mini btn--suave" id="copiar-dir">${I.copiar} Copiar</button></div>${codigoGmail('banda')}` : '';

  return `<div class="cab-vista"><div><h1>Bandeja de documentos</h1><p>Lo que llega por correo espera tu visto bueno. Lo que subes aquí y está claro se registra solo.</p></div><div class="cu-cab">${dir ? `<button type="button" class="btn btn--suave" id="conectar-correo">${I.enchufe} Conectar mi correo</button>` : ''}</div></div>`
    + `<div class="cu-bandeja">${zona('bandeja')}${correo}${como}</div>` + tabs + cuerpo + (dir && db.enModoReal() ? `<details class="cu-rem-plegado"><summary>Quién te manda facturas (${db.remitentes().length})</summary>${seccionRemitentes()}</details>` : '');
};
/** Un Excel o CSV se importa sin IA y no gasta documentos del plan: se pregunta qué trae. Devuelve lo elegido, o null. */
function queEsLaTabla(nombre) {
  const opciones = [['gastos', 'Gastos', 'compras y recibos que pagaste'], ['ventas', 'Ventas', 'lo que vendiste o facturaste'],
    ...(db.permisos().contabilidad ? [['banco', 'Movimientos del banco', 'el archivo que te da tu banco']] : []),
    ['ia', 'No sé: que la IA lo mire', 'gasta 1 documento de tu plan']];
  return new Promise(listo => {
    let elegido = null;
    const d = dialogo(`¿Qué hay en «${nombre.slice(0, 40)}»?`, `<p class="tenue">Los Excel y CSV se importan sin IA y no gastan documentos de tu plan.</p>
      <div class="lectura4">${opciones.map(([v, t, ayuda]) => `<label class="lectura4__item"><input type="radio" name="que" value="${v}"><span><b>${t}</b><small>${ayuda}</small></span></label>`).join('')}</div>`,
    datos => { if (!datos.que) return 'Elige una opción.'; elegido = datos.que; }, 'Seguir');
    d.addEventListener('close', () => listo(elegido));
  });
}
export async function procesarBandeja(lista) {
  let { archivos, notas } = await desempacar(lista); let solos = 0, revisar = 0;
  if (archivos.length > MAX_ARCHIVOS) { notas.push(`Se leyeron los primeros ${MAX_ARCHIVOS} archivos.`); archivos = archivos.slice(0, MAX_ARCHIVOS); }
  const tablas = [], paraLaIa = [];
  for (const archivo of archivos) {
    const que = esTablaArchivo(archivo.name) ? await queEsLaTabla(archivo.name) : 'ia';
    if (que === 'ia') paraLaIa.push(archivo); else if (que) tablas.push([que, archivo]);
  }
  archivos = paraLaIa;
  // las tablas, cada una con su vista previa en su sección (avisan solas cuánto entró)
  for (const [que, archivo] of tablas) await procesar(que, [archivo]);
  if (!archivos.length && !notas.length) return;
  try {
    for (const [k, archivo] of archivos.entries()) {
      fijar.leyendo(`«${archivo.name.slice(0, 34)}»${archivos.length > 1 ? ` (${k + 1} de ${archivos.length})` : ''}`); render();
      let leido; try { leido = await leerArchivoBot(archivo); } catch (e) { notas.push(e.message); continue; }
      const r = await db.leerConIA('auto', leido).catch(() => ({ error: 'no se pudo leer.' }));
      if (r.demo) { notas.push('En la demostración la IA no lee archivos: mira las facturas de ejemplo. Con tu cuenta, lee lo que subas o reenvíes.'); continue; }
      if (r.error) {
        notas.push(`«${leido.nombre}»: ${r.error}`);
        if (r.codigo !== 'tope_documentos') continue;
        if (k + 1 < archivos.length) notas.push(`${plural(archivos.length - k - 1, 'archivo quedó', 'archivos quedaron')} sin leer.`);
        break;
      }
      const x = r.documento ? await db.aLaBandejaDoc(leido.nombre, r.documento, archivo) : await db.aLaBandeja(leido.nombre, r.gastos ?? [], archivo);
      solos += x.solos; revisar += x.revisar; for (const f of x.filas ?? []) if (f.estado !== 'para_revisar') notas.push(db.avisoDe(f));
    }
  } finally { fijar.leyendo(''); render(); }
  const partes = [solos && plural(solos, 'se registró solo', 'se registraron solos'), revisar && `${plural(revisar, 'queda', 'quedan')} para revisar`].filter(Boolean);
  if (partes.length) aviso(`${partes.join(' · ')}.${notas.length ? ' ' + notas.join(' ') : ''}`);
  else aviso(notas.join(' ') || 'No encontramos facturas.', true);
}
/** El archivo original dentro de la ventana: el PDF tal cual; la foto se baja primero (así lo permite la seguridad de la página). */
export async function pintarArchivo(caja, ruta, url) {
  const sin = texto => `<div class="cu-revisar__sin">${I.recibo}<p>${texto}</p></div>`;
  const otra = `<a class="btn btn--mini btn--suave" href="${esc(url)}" target="_blank" rel="noopener">Abrir en otra pestaña</a>`;
  if (/\.pdf$/i.test(ruta)) { caja.innerHTML = `<iframe src="${esc(url)}" title="Documento original"></iframe>${otra}`; return ''; }
  if (/\.(jpe?g|png|webp|gif)$/i.test(ruta)) {
    try { const r = await fetch(url); if (!r.ok) throw new Error(); const u = URL.createObjectURL(await r.blob()); caja.innerHTML = `<img src="${u}" alt="Documento original">${otra}`; return u; } catch { /* abajo */ }
  }
  caja.innerHTML = sin('Este tipo de archivo no se puede ver aquí.') + otra; return '';
}
function corregirBandeja(b) {
  const g = b.gasto ?? {};
  const avisos = (b.avisos ?? []).map(a => `<li class="cu-av ${AVISO_CLASE[a.tipo] || 'cu-av--gris'}">${a.grave ? I.alerta : I.info}<span>${esc(a.texto)}</span></li>`).join('');
  const sin = texto => `<div class="cu-revisar__sin">${I.recibo}<p>${texto}</p></div>`;
  const d = dialogo(g.proveedor ? `Revisar: ${g.proveedor}` : 'Registrar factura', `<div class="cu-revisar__doc"><small>${deDonde(b)}${b.archivo ? ` · ${esc(b.archivo)}` : ''}</small><div class="cu-revisar__vista">${sin(b.ruta ? 'Abriendo el archivo…' : db.enModoReal() ? 'Este documento no tiene archivo guardado.' : 'En la demostración no hay archivos. Con tu cuenta, aquí ves la foto o el PDF mientras revisas los datos.')}</div></div>
    <div class="cu-revisar__datos">${avisos ? `<ul class="cu-avisos">${avisos}</ul>` : ''}${camposGasto({ ...g, fecha: g.fecha || hoy() })}</div>`, x => {
    const e = validar(x); if (e) return e;
    const r = db.aprobar(b.id, { ...conItbms(x), monto: +x.monto, itbms: +conItbms(x).itbms || 0 }); if (r.error) return r.error;
    render(); aviso(`Registrado. La próxima factura de ${r.gasto.proveedor || 'este proveedor'} ya sale así.`);
  }, 'Registrar');
  d.classList.add('cu-revisar');
  if (b.ruta) db.verArchivo(b.id).then(async u => {
    const caja = $('.cu-revisar__vista', d); if (!caja || !d.isConnected) return;
    if (!u) { caja.innerHTML = sin('No se encontró el archivo.'); return; }
    const temporal = await pintarArchivo(caja, b.ruta, u);
    if (temporal) d.addEventListener('close', () => URL.revokeObjectURL(temporal));
  });
}


/** Los eventos de esta vista (v = el contenedor #vista, o null si no hay vista). */
export function enlazarBandeja(v) {
  $('#conectar-correo')?.addEventListener('click', () => guiaCorreo());
  $('#form-remitente')?.addEventListener('submit', e => { e.preventDefault(); const f = e.target, r = db.agregarRemitente(f.correo.value, f.nombre.value); if (r.error) return aviso(r.error, true); render(); aviso(r.ya ? 'Ese correo ya estaba en la lista.' : 'Listo: lo que mande ese correo se leerá solo.'); });
  $('#copiar-dir')?.addEventListener('click', () => navigator.clipboard.writeText(db.direccionFacturas()).then(() => aviso('Correo copiado'), () => aviso('No se pudo copiar. Selecciónalo y cópialo.', true)));
  if (!v) return;
  v.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
    // un doble clic no actúa dos veces: al irse la tarjeta, la siguiente sube bajo el cursor y recibiría el segundo clic
    if (['aprobarDoc', 'guardarDoc', 'aprobar', 'descartar', 'deshacer', 'recuperar'].some(k => k in d)) {
      if (e.detail > 1 || Date.now() - ultimaAccion < 600) return;
      ultimaAccion = Date.now();
    }
    if (d.bandejaTab) { bandejaTab = d.bandejaTab; return render(); }
    if (d.aprobarDoc) { const t = e.target.closest('.cu-doc'), el = {}; $$('[data-doc-k]', t).forEach(s => el[s.dataset.docK] = s.value); const r = db.aprobarDoc(d.aprobarDoc, el); if (r.error) { render(); return aviso(r.error, true); } render(); return aviso(db.avisoDe(db.bandeja().find(x => x.id === d.aprobarDoc)).replace(/^Te llegó /, 'Listo: ')); }
    if (d.guardarDoc) { db.aprobarDoc(d.guardarDoc, { guardar: true }); render(); return aviso('Guardado'); }
    if (d.copiarCodigo) return navigator.clipboard.writeText(d.copiarCodigo).then(() => aviso('Código copiado'), () => aviso('No se pudo copiar.', true));
    if (d.registrarFijo) { const f = db.fijos(d.mesFijo).find(x => x.clave === d.registrarFijo); return f && dialogo(`Registrar: ${f.proveedor}`, camposGasto({ ...f, fecha: f.banco?.fecha || (f.espera <= hoy() ? f.espera : hoy()), itbms: '' }), x => { const er = validar(x); if (er) return er; const [g] = db.agregarGastos([x]); db.cuadrarSolos(); render(); aviso(`${g.proveedor} registrado${db.banco().some(m => m.cuadra_id === g.id) ? ' y cuadrado con el banco' : ''}.`); }, 'Registrar'); }
    if (d.ocultarFijo) { const f = db.fijos(d.mesFijo).find(x => x.clave === d.ocultarFijo); return f && dialogo(`¿Ya no pagas ${f.proveedor}?`, `<p>Enlaza Cuentas deja de esperar esta factura cada mes. Puedes volver a esperarla desde la Bandeja.</p>`, () => { db.ocultarFijo(f.clave, f.proveedor); render(); aviso(`Ya no se espera ${f.proveedor}.`); }, 'Ya no la pago'); }
    if (d.mostrarFijo) { db.mostrarFijo(d.mostrarFijo); render(); return aviso('Se vuelve a esperar cada mes.'); }
    if (d.aprobar) { const r = db.aprobar(d.aprobar); if (r.error) { render(); return aviso(r.error, true); } render(); return aviso(`${r.gasto.proveedor || 'Gasto'} registrado${db.banco().some(m => m.cuadra_id === r.gasto.id) ? ' y cuadrado con el banco' : ''}.`); }
    if (d.corregir) { const b = db.bandeja().find(x => x.id === d.corregir); return b && corregirBandeja(b); }
    if (d.descartar) { db.descartar(d.descartar); render(); return aviso('Descartada. Si fue un error, recupérala en «Registrados».'); }
    if (d.recuperar) { if (db.recuperar(d.recuperar)) { render(); aviso('Recuperada'); } return; }
    if (d.deshacer) { if (!db.deshacer(d.deshacer)) return aviso('No se pudo deshacer (¿el mes está cerrado?).', true); render(); return aviso('Deshecho: volvió a «Para revisar».'); }
    if (d.verArchivo) { return db.verArchivo(d.verArchivo).then(u => u ? window.open(u, '_blank', 'noopener') : aviso(db.enModoReal() ? 'No se encontró el archivo.' : 'En la demostración no hay archivos guardados.', true)); }
    if (d.quitarRemitente) { db.quitarRemitente(d.quitarRemitente); render(); return aviso('Quitado. Lo que mande ese correo quedará para revisar a mano.'); }
  });
}
