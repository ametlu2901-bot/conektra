// «+ Registrar»: un solo botón, desde cualquier pantalla, para empezar una operación. Solo salen las que tu rol y tu plan permiten.
import * as db from '../datos.js?v=4be9371a';
import { I } from '../iconos.js?v=0392ac11';
import { $, $$, aviso, campo, dialogo, dinero, esc, fechaCorta, render } from './comun.js?v=5a6adfad';
import { nuevoGasto, nuevaVenta } from './movimientos.js?v=53129094';
import { nuevaPlanilla } from './planilla.js?v=353c20fe';
import { dialogoPago } from './proveedores.js?v=53129094';
import { dialogoCobro } from './clientes.js?v=53129094';

export const puedeRegistrar = () => db.permisos().registrar && !(db.listo() && !db.habilitado());

// sin evento «hashchange»: así se puede abrir la ventana de la pantalla nueva dentro del mismo toque
const irA = ruta => { history.pushState(null, '', `#/${ruta}`); render(); window.scrollTo(0, 0); };

/** Va a la pantalla y abre la ventana del pago o el cobro; si hay varias facturas, primero pregunta cuál. */
function elegir(ruta, titulo, pregunta, lista, abrir, nada) {
  irA(ruta);
  if (!lista.length) return aviso(nada, true);
  if (lista.length === 1) return abrir(lista[0][0]);
  dialogo(titulo, campo(pregunta, `<select name="cual">${lista.map(([id, nombre, x]) => `<option value="${esc(id)}">${esc(nombre || 'Sin nombre')} · ${dinero(x.saldo)}${x.vence ? ` · vence ${fechaCorta(x.vence)}` : ''}</option>`).join('')}</select>`),
    d => { setTimeout(() => abrir(d.cual), 0); }, 'Seguir');
}

function opciones() {
  const p = db.permisos();
  return [
    { id: 'venta', g: 0, ico: 'pago', t: 'Nueva venta', ayuda: 'Lo que entró', hacer: () => nuevaVenta() },
    { id: 'gasto', g: 0, ico: 'recibo', t: 'Nuevo gasto', ayuda: 'Lo que pagaste', hacer: () => nuevoGasto() },
    { id: 'subir', g: 0, ico: 'subir', t: 'Subir documento', ayuda: 'Factura, extracto o comprobante: la IA lo lee', hacer: () => { irA('bandeja'); $('#archivo')?.click(); } },
    db.permite('proveedores') && { id: 'credito', g: 1, ico: 'tienda', t: 'Compra a crédito', ayuda: 'Te la fían: queda en Proveedores', hacer: () => nuevoGasto({ forma: 'credito' }) },
    p.contabilidad && db.permite('proveedores') && { id: 'pagar', g: 1, ico: 'banco', t: 'Pagar a un proveedor', ayuda: 'Abonar o saldar una factura', hacer: () => elegir('proveedores', 'Pagar a un proveedor', '¿Qué factura vas a pagar?', db.porPagar().map(x => [x.gasto.id, x.gasto.proveedor, x]), dialogoPago, 'No tienes facturas por pagar.') },
    p.contabilidad && db.permite('credito') && { id: 'cobrar', g: 1, ico: 'check', t: 'Cobrar a un cliente', ayuda: 'Una venta a crédito', hacer: () => elegir('clientes', 'Cobrar a un cliente', '¿Qué venta te pagaron?', db.porCobrar().map(x => [x.venta.id, x.venta.cliente, x]), dialogoCobro, 'No tienes ventas por cobrar.') },
    p.contabilidad && db.permite('planilla') && { id: 'planilla', g: 2, ico: 'usuario', t: 'Nueva planilla', ayuda: 'Quincena, mes o décimo', hacer: () => { irA('planilla'); nuevaPlanilla(); } },
  ].filter(Boolean);
}

const GRUPOS = ['Operaciones diarias', 'Cobros y pagos', 'Personal'];
export function abrirRegistrar() {
  const L = opciones(), d = document.createElement('dialog');
  d.className = 'dialogo cu-reg'; d.setAttribute('aria-labelledby', 'reg-t');
  d.innerHTML = `<header><h3 id="reg-t">¿Qué vas a registrar?</h3><button type="button" class="icono-btn" data-cerrar aria-label="Cerrar">${I.cerrar}</button></header>
    <div class="cu-reg__lista">${GRUPOS.map((t, i) => { const G = L.filter(o => o.g === i); return G.length ? `<section aria-label="${t}"><h4>${t}</h4>${G.map(o => `<button type="button" data-op="${o.id}"><i>${I[o.ico]}</i><span><b>${o.t}</b><small>${o.ayuda}</small></span></button>`).join('')}</section>` : ''; }).join('')}</div>`;
  document.body.append(d); d.showModal();
  d.addEventListener('close', () => d.remove());
  $('[data-cerrar]', d).addEventListener('click', () => d.close());
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
  $$('[data-op]', d).forEach(b => b.addEventListener('click', () => { d.close(); d.remove(); L.find(o => o.id === b.dataset.op).hacer(); }));
  $('[data-op]', d)?.focus();
}
