// La campana: lo que llegó y dónde se puso.
import * as db from '../datos.js?v=07248ad3';
import { I } from '../iconos.js?v=0392ac11';
import { DESTINOS, RUTAS as RUTA_DESTINO, partesAviso } from '../destino.js?v=20a70998';
import { haceCuanto } from './bandeja.js?v=2d809c32';
import { $, $$, campanaAbierta, dinero, esc, fijar, plural, render } from './comun.js?v=17f8ee6a';

// ------------------------------------------------------------------ campana: lo que llegó y dónde se puso
export const rutaDe = b => RUTA_DESTINO[b.estado === 'para_revisar' || b.estado === 'error' ? 'bandeja' : b.destino || DESTINOS[b.tipo || 'factura_compra']] || '#/bandeja';
export function campana(fila = false) {
  const n = db.sinVer().length;
  return `<div class="cu-campana${fila ? ' cu-campana--fila' : ''}"><button type="button" class="${fila ? 'cu-avisos-btn' : 'icono-btn'}" data-campana aria-expanded="${campanaAbierta}" aria-controls="caja-avisos" aria-label="${n ? plural(n, 'aviso nuevo', 'avisos nuevos') : 'Avisos'}">${I.campana}${fila ? '<span>Avisos</span>' : ''}${n ? `<b>${n > 9 ? '9+' : n}</b>` : ''}</button></div>`;
}
const ICONO_DOC = { factura_compra: 'recibo', extracto_banco: 'banco', factura_venta: 'factura', pago_cliente: 'pago', pago_proveedor: 'pago', nota_credito: 'recibo', planilla: 'usuario', otro: 'info' };
export function cajaCampana() {
  if (!campanaAbierta) return '';
  const n = db.sinVer().length, B = db.bandeja().slice(0, 20);
  const atencion = b => b.estado === 'para_revisar' || b.estado === 'error';
  const revisar = B.filter(atencion), listo = B.filter(b => !atencion(b)).slice(0, 10);
  const fila = b => { const x = partesAviso(b);
    return `<li class="cu-av2 cu-av2--${x.estado}${b.visto === false ? ' nuevo' : ''}"><i class="cu-av2__ic">${I[ICONO_DOC[b.tipo || 'factura_compra']] || I.info}</i>
      <div class="cu-av2__txt"><b>${esc(x.titulo)}${x.monto ? ` <span class="cu-av2__monto">${dinero(x.monto)}</span>` : ''}</b>
        <span class="cu-av2__estado"><em>${esc(x.estadoTxt)}</em>${x.detalle ? ` ${esc(x.detalle)}` : ''}</span>
        <small>${haceCuanto(b.recibido)}${b.origen === 'correo' ? ' · por correo' : ' · subido'}</small></div>
      <a class="btn btn--mini ${x.estado === 'revisar' ? 'btn--tinta' : 'btn--suave'}" href="${rutaDe(b)}" data-visto="${esc(b.id)}">${x.estado === 'revisar' ? 'Revisar' : x.estado === 'error' ? 'Abrir' : 'Ver'}</a></li>`; };
  const grupo = (t, l) => l.length ? `<h4>${t} <span>${l.length}</span></h4><ul>${l.map(fila).join('')}</ul>` : '';
  return `<div class="cu-campana__caja" id="caja-avisos" role="dialog" aria-label="Avisos" tabindex="-1"><header><b>Avisos${db.negocios().length > 1 ? ` de ${esc(db.negocio().nombre)}` : ''}</b>${n ? `<span class="cu-av2__nuevos">${plural(n, 'nuevo', 'nuevos')}</span><button type="button" class="cu-enlace" id="todo-visto">Marcar todo como visto</button>` : ''}</header>
      <div class="cu-campana__lista">${B.length ? grupo('Necesita tu ojo', revisar) + grupo('Ya quedó', listo) : `<p class="cu-av2__vacio">${I.check}<span>Todavía no ha llegado nada. Lo que llegue a tu correo de facturas aparece aquí.</span></p>`}</div>
      <a class="cu-campana__todo" href="#/bandeja">Ver todo en la Bandeja →</a></div>`;
}


/** Los eventos de esta vista (v = el contenedor #vista, o null si no hay vista). */
export function enlazarCampana(v) {
  if (!v) return;
  $$('[data-campana]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); fijar.campanaAbierta(!campanaAbierta); fijar.menuAbierto(false); render(); if (campanaAbierta) $('#caja-avisos')?.focus(); }));
  $('#todo-visto')?.addEventListener('click', e => { e.stopPropagation(); db.marcarVisto(); render(); });
}
