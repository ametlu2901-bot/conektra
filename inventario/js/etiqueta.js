// Las etiquetas con el QR de un producto, para el panel y para la tablet. La página va sin margen: así el navegador no
// les agrega la fecha, el título ni la dirección. Medidas en milímetros y letra en puntos.
import { svgQr } from './qr.js?v=119';

export const TAMANOS = [
  { id: '50x30', nombre: '50 × 30 mm', ancho: 50, alto: 30, letra: 8.5 },
  { id: '40x30', nombre: '40 × 30 mm', ancho: 40, alto: 30, letra: 7 },
  { id: '62x29', nombre: '62 × 29 mm', ancho: 62, alto: 29, letra: 9.5 },
  { id: 'carta', nombre: 'Hoja carta: 24', ancho: 66, alto: 32, letra: 10, columnas: 3, filas: 8 },
  { id: 'estante', nombre: 'Hoja carta: 8 grandes', ancho: 100, alto: 63, letra: 16, columnas: 2, filas: 4 },
];
const tamanoDe = id => TAMANOS.find(t => t.id === id) ?? TAMANOS[0];
export const porHoja = id => { const t = tamanoDe(id); return t.filas ? t.filas * t.columnas : 1; };
/** «3 etiquetas en 1 hoja»; en rollo, cada una es su propio pedazo. */
export function cuanto(id, n) {
  const etiquetas = `${n} ${n === 1 ? 'etiqueta' : 'etiquetas'}`;
  if (!tamanoDe(id).filas) return `${n === 1 ? 'Sale' : 'Salen'} ${etiquetas} del rollo.`;
  const hojas = Math.ceil(n / porHoja(id));
  return `${etiquetas} en ${hojas} ${hojas === 1 ? 'hoja' : 'hojas'} (caben ${porHoja(id)} por hoja).`;
}

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const etiqueta = (p, direccion) => `<div class="etiqueta">${svgQr(direccion)}<div><b>${esc(p.nombre)}</b>${p.codigo ? `<strong>${esc(p.codigo)}</strong>` : ''}<small>${esc(p.qr)}</small></div></div>`;

function estilo(t) {
  const qr = Math.min(t.alto - 4, t.ancho * 0.5);
  const hoja = t.filas
    ? `@page { size: letter; margin: 0 }
      #impresion .pagina { width: 215mm; height: 278mm; display: grid; grid-template-columns: repeat(${t.columnas}, ${t.ancho}mm); grid-auto-rows: ${t.alto}mm; justify-content: center; align-content: start; padding-top: ${(278 - t.filas * t.alto) / 2}mm; box-sizing: border-box; break-after: page; }
      #impresion .etiqueta { border: .2mm dashed #aaa; }`
    : `@page { size: ${t.ancho}mm ${t.alto}mm; margin: 0 }
      #impresion .pagina { width: ${t.ancho}mm; height: ${t.alto - 0.5}mm; break-after: page; }
      #impresion .etiqueta { width: 100%; height: 100%; }`;
  return `@media print {
      html, body { margin: 0 !important; padding: 0 !important; }
      #impresion.etiquetas { display: block; color: #000; }
      #impresion .pagina:last-of-type { break-after: auto; }
      #impresion .etiqueta { display: flex; align-items: center; gap: ${t.ancho * 0.035}mm; padding: 2mm; box-sizing: border-box; overflow: hidden; border-radius: 0; }
      #impresion .etiqueta svg { width: ${qr}mm; height: ${qr}mm; flex: none; }
      #impresion .etiqueta div { display: flex; flex-direction: column; gap: .8mm; min-width: 0; font-family: Arial, sans-serif; line-height: 1.12; overflow-wrap: anywhere; }
      #impresion .etiqueta b { font-size: ${t.letra}pt; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; color: #000; }
      #impresion .etiqueta strong { font-size: ${t.letra * 1.15}pt; font-weight: 800; color: #000; }
      #impresion .etiqueta small { font: ${Math.max(5.5, t.letra * 0.65)}pt ui-monospace, Consolas, monospace; color: #000; }
      ${hoja}
    }`;
}

/** `lista`: un producto por etiqueta (repetido para las copias). `direccion(p)`: lo que lleva su QR. */
export function imprimirEtiquetas(lista, id, direccion) {
  const t = tamanoDe(id), van = porHoja(t.id), paginas = [];
  for (let i = 0; i < lista.length; i += van) paginas.push(`<div class="pagina">${lista.slice(i, i + van).map(p => etiqueta(p, direccion(p))).join('')}</div>`);
  document.getElementById('impresion')?.remove();
  const hoja = Object.assign(document.createElement('div'), { id: 'impresion', className: 'etiquetas' });
  hoja.innerHTML = `<style>${estilo(t)}</style>${paginas.join('')}`;
  document.body.append(hoja);
  addEventListener('afterprint', () => hoja.remove(), { once: true });
  // en la app de Android print() no hace nada: se le pide a la app, con la medida del rollo (0 = hoja carta)
  if (globalThis.EnlazaApp) globalThis.EnlazaApp.imprimir(t.filas ? 0 : t.ancho, t.filas ? 0 : t.alto);
  else print();
}
