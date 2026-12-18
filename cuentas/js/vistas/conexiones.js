// Conexiones: sistemas de cobro y factura electrónica.
import * as db from '../datos.js?v=0eb8a908';
import { I } from '../iconos.js?v=9978ac99';
import { $, SISTEMA, V, aviso, campo, dialogo, dinero, esc, fechaCorta, fijar, plural, render } from './comun.js?v=93d7a6b5';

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
    <div class="caja cu-fe-aviso" role="note">${I.alerta}<span><b>En demostración:</b> las facturas que emitas aquí no van a la DGI y no tienen validez fiscal. ${n ? `Llevas ${n === 1 ? '1 factura' : `${n} facturas`} de demostración. ` : ''}Te avisamos cuando se puedan emitir de verdad.</span></div>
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
export function dialogoFactura(ventaId) {
  const v = db.ventas().find(x => x.id === ventaId); if (!v) return;
  const hechas = db.facturasDe(ventaId), e = db.emisorFE();
  if (hechas.length) {
    const f = hechas.at(-1);
    return dialogo(`Factura ${f.punto}-${String(f.numero).padStart(10, '0')}`, `<dl class="cu-dl"><div><dt>Estado</dt><dd>${f.estado === 'demo' ? '<span class="pill pill--aviso">Demostración: no se mandó a la DGI</span>' : f.estado === 'autorizada' ? '<span class="pill pill--pagado">Autorizada por la DGI</span>' : esc(f.estado)}</dd></div>
      <div><dt>CUFE</dt><dd class="mono" style="word-break:break-all">${esc(f.cufe || '—')}</dd></div><div><dt>Cliente</dt><dd>${esc(f.receptor?.nombre || 'Consumidor final')}${f.receptor?.ruc ? ` · RUC ${esc(f.receptor.ruc)}-${esc(f.receptor.dv ?? '')}` : ''}</dd></div>
      <div><dt>Total</dt><dd>${dinero(f.total)} <small class="tenue">(ITBMS ${dinero(f.itbms)})</small></dd></div></dl>${f.error ? `<p class="rojo">${esc(f.error)}</p>` : ''}`, () => {}, 'Listo');
  }
  if (!e.ruc) return dialogo('Primero, los datos de tu negocio', '<p>Para emitir facturas electrónicas pon el RUC, el DV y la razón social de tu negocio en <b>Ajustes › Conexiones › Factura electrónica</b>.</p>', () => { fijar.ajustesTab('conexiones'); location.hash = '#/ajustes'; }, 'Ir a Ajustes');
  dialogo('Emitir factura electrónica', `<p class="tenue">Venta del ${fechaCorta(v.fecha)} por <b>${dinero(v.monto)}</b>${v.itbms ? ` (ITBMS ${dinero(v.itbms)})` : ''}. <b>Modo demostración:</b> se arma y se guarda, pero todavía no se manda a la DGI.</p>
    ${campo('Cliente', '<select name="tipo"><option value="consumidor">Consumidor final</option><option value="contribuyente">Contribuyente (con RUC)</option><option value="extranjero">Extranjero</option></select>')}
    ${campo('Nombre o razón social', `<input name="nombre" maxlength="100" value="${esc(v.cliente || '')}">`)}
    <div class="cu-dos">${campo('RUC (si es contribuyente)', '<input name="ruc" maxlength="30" placeholder="8-123-456">')}${campo('DV', '<input name="dv" maxlength="2" inputmode="numeric">')}</div>
    ${campo('Dirección (opcional)', '<input name="direccion" maxlength="100">')}`, x => {
      db.emitirFactura(ventaId, { tipo: x.tipo, nombre: x.nombre, ruc: x.ruc, dv: x.dv, direccion: x.direccion }).then(r => { render(); aviso(r.error || (r.demo ? 'Factura de demostración guardada (no se mandó a la DGI)' : 'Factura electrónica emitida'), !!r.error); });
    }, 'Emitir factura');
}


/** Los eventos de esta vista (v = el contenedor #vista, o null si no hay vista). */
export function enlazarConexiones(v) {
  $('#pedir-conexion')?.addEventListener('click', () => dialogo('Conectar mi sistema de cobros', `<p class="tenue">Cuéntanos qué usas y te escribimos para conectarlo. No pongas aquí contraseñas ni claves.</p>
      ${campo('Sistema', `<select name="sistema">${db.SISTEMAS.map(([s, t]) => `<option value="${s}">${t}</option>`).join('')}</select>`)}${campo('Cómo lo llamas', '<input name="nombre" maxlength="80" placeholder="Ej.: POS de las sucursales">')}
      ${campo('Algo más que debamos saber', '<textarea name="nota" rows="3" maxlength="1000" placeholder="Cuántas sucursales, quién es tu proveedor, si ya pediste el acceso a la API…"></textarea>')}`, d => {
    db.pedirIntegracion(d).then(r => { if (r.error) return aviso(r.error, true); render(); aviso('Listo: te escribimos para conectarlo.'); });
  }, 'Enviar'));
  if (!v) return;
  $('#form-fe')?.addEventListener('submit', e => { e.preventDefault(); const r = db.guardarEmisorFE(Object.fromEntries(new FormData(e.target))); if (r.error) return aviso(r.error, true); render(); aviso('Datos del emisor guardados'); });
}
