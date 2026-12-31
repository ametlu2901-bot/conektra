// «Primeros pasos»: lo que ve quien acaba de crear su empresa, para no quedarse mirando cifras en cero.
// Se quita solo cuando las tres cosas están hechas, o con «Ocultar».
import { S, al, esc, yo, puede } from './ui.js?v=115';
import { ir } from './menu.js?v=115';

const clave = () => 'inventario-pasos:' + (S.E.empresa ?? '');
const oculto = () => { try { return localStorage.getItem(clave()) === '1'; } catch (_) { return false; } };

/** Las tres cosas, con lo que ya está hecho. Solo para quien manda (puede importar e invitar). */
function pasos() {
  const E = S.E;
  return [
    { hecho: E.productos.length > 0, titulo: 'Carga tus productos', linea: 'Sube tu Excel o anótalos uno por uno.',
      botones: [['Subir Excel', 'productos', '[data-importar="productos"]'], ['Anotar uno', 'productos', '#nuevo-producto']] },
    { hecho: E.personas.length > 1 || E.invitaciones.length > 0, titulo: 'Invita a tu equipo', linea: 'Cada quien entra con su correo y ve solo lo suyo.',
      botones: [['Invitar persona', 'equipo', '#invitar']] },
    { hecho: E.ventas.length > 0, titulo: 'Anota tu primera venta', linea: E.productos.length ? 'Descuenta sola de la bodega que vendió.' : 'Cuando tengas productos.',
      botones: E.productos.length ? [['Registrar venta', 'productos', '#nueva-venta']] : [] },
  ];
}

export const mandaAqui = () => puede('importar') && puede('equipo') && puede('vender') && !yo().bodegas;
export function faltanPasos() {
  return mandaAqui() && !oculto() && pasos().some(p => !p.hecho);
}

export function vistaPasos() {
  const lista = pasos(), van = lista.filter(p => p.hecho).length;
  return `<section class="caja pasos" aria-label="Primeros pasos">
    <header><h2>Primeros pasos</h2><span>${van} de ${lista.length}</span><button type="button" class="enlace" data-ocultar-pasos>Ocultar</button></header>
    <ol>${lista.map((p, i) => `<li class="${p.hecho ? 'ya' : ''}"><i aria-hidden="true">${p.hecho ? '✓' : i + 1}</i><div><h3>${esc(p.titulo)}</h3><p>${esc(p.linea)}</p>${p.hecho || !p.botones.length ? '' : `<div class="pasos-botones">${p.botones.map(([t, seccion, boton], j) => `<button type="button" class="${j ? 'btn-linea' : 'btn'}" data-paso="${seccion}" data-boton='${boton}'>${t}</button>`).join('')}</div>`}</div></li>`).join('')}</ol>
  </section>`;
}

export function conectarPasos() {
  al('[data-paso]', 'click', ev => { const { paso, boton } = ev.currentTarget.dataset; ir(paso, boton); });
  al('[data-ocultar-pasos]', 'click', () => {
    try { localStorage.setItem(clave(), '1'); } catch (_) { /* sin almacenamiento */ }
    S.pintar();
  });
}
