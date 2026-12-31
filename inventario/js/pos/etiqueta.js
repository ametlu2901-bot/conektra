// Etiquetas desde la tablet: una por hoja, del tamaño del rollo, para una impresora de etiquetas que Android
// reconozca. «Hoja carta» sirve con cualquier impresora normal.
import { svgQr } from '../qr.js?v=118';

export const TAMANOS = [['50x30', '50 × 30 mm'], ['40x30', '40 × 30 mm'], ['62x29', '62 × 29 mm'], ['carta', 'Hoja carta']];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** La dirección que lleva el QR: la ficha del panel. La cámara de la tablet la entiende igual. */
export const direccionDe = p => new URL(`../#p/${p.qr}`, location.href.split(/[?#]/)[0]).href;

export const etiqueta = p => `<div class="etiqueta">${svgQr(direccionDe(p))}<div><b>${esc(p.nombre)}</b><span>${esc(p.codigo)}</span><small>${esc(p.qr)}</small></div></div>`;

export function imprimirQr(p, tamano, copias) {
  document.getElementById('impresion')?.remove();
  const [ancho, alto] = tamano.split('x').map(Number);
  const hoja = Object.assign(document.createElement('div'), { id: 'impresion', className: alto ? 'rollo' : 'carta' });
  const lado = alto ? Math.min(alto - 4, ancho * 0.52) : 24;
  const medida = alto ? `@page { size: ${ancho}mm ${alto}mm; margin: 0 } #impresion .etiqueta { width: ${ancho}mm; height: ${alto - 0.5}mm }` : '@page { margin: 8mm }';
  hoja.innerHTML = `<style>${medida} #impresion svg { width: ${lado}mm; height: ${lado}mm }</style>${etiqueta(p).repeat(copias)}`;
  document.body.append(hoja);
  addEventListener('afterprint', () => hoja.remove(), { once: true });
  // en la app de Android print() no hace nada: se le pide a la app, con la medida del rollo
  if (globalThis.EnlazaApp) globalThis.EnlazaApp.imprimir(ancho || 0, alto || 0);
  else print();
}
