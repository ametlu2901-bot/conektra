/* «Sube tu catálogo» (Bot → Lo que sabe tu bot): lee en el navegador el archivo que sube el negocio.
   - Excel (.xlsx, .xls) y CSV: con SheetJS (se baja solo cuando hace falta) → una tabla por hoja y su texto.
   - Texto (.txt): tal cual.  - PDF: en base64; solo la IA del servidor lo puede leer (función bot-leer).
   lecturaLocal() saca productos y datos de una tabla o un texto sin IA: para la demostración y para cuando la IA
   no está activada. Nada se guarda aquí: la pantalla muestra lo encontrado y el dueño elige qué agregar. */
const SHEETJS = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs';
export const ACEPTA = '.xlsx,.xls,.csv,.pdf,.txt';
export const MAX_TEXTO = 60000;            // lo mismo que acepta el servidor (ia.ts)
const MAX_PDF_BYTES = 4_400_000;           // en base64 queda por debajo de los 6 MB del servidor
const MAX_ARCHIVO = 15_000_000;

const extension = n => (String(n).split('.').pop() || '').toLowerCase();
const celda = v => String(v ?? '').replace(/\s+/g, ' ').trim();
function base64(archivo) {
  return new Promise((ok, mal) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(',')[1] || '');
    r.onerror = () => mal(new Error('No se pudo abrir el archivo.'));
    r.readAsDataURL(archivo);
  });
}
/** Si el texto no cabe, se corta en una línea completa y se avisa (nunca se corta sin decirlo). */
function recortar(leido) {
  if (leido.texto.length <= MAX_TEXTO) return { ...leido, cortado: false };
  const corte = leido.texto.lastIndexOf('\n', MAX_TEXTO);
  const texto = leido.texto.slice(0, corte > 0 ? corte : MAX_TEXTO);
  return { ...leido, texto, cortado: true, lineas: texto.split('\n').length };
}

/** Lee el archivo. Devuelve { nombre, tipo: 'tabla' | 'texto' | 'pdf', texto?, hojas?, pdf?, cortado? } o lanza un error claro. */
export async function leerArchivoBot(archivo) {
  const nombre = archivo?.name || 'archivo', ext = extension(nombre);
  if (!archivo || !archivo.size) throw new Error('El archivo está vacío.');
  if (archivo.size > MAX_ARCHIVO) throw new Error('Ese archivo es muy grande. Súbelo en partes (hasta 15 MB).');
  if (ext === 'pdf') {
    if (archivo.size > MAX_PDF_BYTES) throw new Error('Ese PDF es muy grande. Súbelo en partes (hasta unos 4 MB).');
    return { nombre, tipo: 'pdf', pdf: await base64(archivo) };
  }
  if (ext === 'txt') return recortar({ nombre, tipo: 'texto', texto: (await archivo.text()).trim() });
  if (!['xlsx', 'xls', 'csv'].includes(ext)) throw new Error('Sube un Excel (.xlsx o .xls), un CSV, un PDF o un texto (.txt).');
  let XLSX;
  try { XLSX = await import(SHEETJS); } catch (_) { throw new Error('No se pudo cargar el lector de Excel. Revisa tu conexión e inténtalo otra vez.'); }
  const libro = ext === 'csv' ? XLSX.read(await archivo.text(), { type: 'string' }) : XLSX.read(await archivo.arrayBuffer(), { type: 'array' });
  const hojas = libro.SheetNames.map(n => ({
    nombre: n,
    filas: XLSX.utils.sheet_to_json(libro.Sheets[n], { header: 1, raw: false, defval: '', blankrows: false })
      .map(f => f.map(celda)).filter(f => f.some(Boolean)),
  })).filter(h => h.filas.length);
  if (!hojas.length) throw new Error('El archivo no tiene datos.');
  const texto = hojas.map(h => `${hojas.length > 1 ? `Hoja «${h.nombre}»:\n` : ''}${h.filas.map(f => f.join(' | ')).join('\n')}`).join('\n\n');
  return recortar({ nombre, tipo: 'tabla', texto, hojas });
}

// ------------------------------------------------------------------ sin IA (demostración o IA apagada)
const sinAcentos = t => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const RE_NOMBRE = /nombre|producto|articulo|item|servicio|plato|modelo/;
const RE_PRECIO = /precio|costo|valor|pvp|monto|tarifa|\$/;
const RE_DETALLE = /detalle|descripcion|presentacion|tamano|nota|categoria|contenido/;
function comoPrecio(v) {
  const t = celda(v); if (!t) return '';
  if (/^[\d.,]+$/.test(t)) { const n = Number(t.replace(/,(?=\d{3}\b)/g, '').replace(',', '.')); return Number.isFinite(n) ? '$' + n.toFixed(2) : t.slice(0, 20); }
  return t.slice(0, 20);
}
/**
 * Saca lo que se pueda sin IA. Tablas con columnas de nombre y precio → productos; el resto, filas como datos de la
 * memoria. Texto: las líneas con precio son productos (leerLista del editor) y las demás, datos.
 */
export function lecturaLocal(leido, leerLista) {
  const r = { resumen: '', productos: [], preguntas: [], memoria: [], local: true };
  const dato = texto => { texto = celda(texto).slice(0, 400); if (texto) r.memoria.push({ tipo: 'dato', texto, vence: '' }); };
  if (leido.tipo === 'tabla') {
    for (const h of leido.hojas) {
      const cab = h.filas[0].map(sinAcentos);
      let iN = cab.findIndex(c => RE_NOMBRE.test(c));
      const iP = cab.findIndex(c => RE_PRECIO.test(c));
      if (iN < 0) iN = cab.findIndex(c => /descripcion/.test(c));
      const iD = cab.findIndex((c, k) => k !== iN && k !== iP && RE_DETALLE.test(c));
      if (iN >= 0 && iP >= 0) {
        for (const f of h.filas.slice(1)) {
          const nombre = celda(f[iN]).slice(0, 80); if (!nombre) continue;
          r.productos.push({ nombre, precio: comoPrecio(f[iP]), detalle: iD >= 0 ? celda(f[iD]).slice(0, 160) : '' });
        }
      } else {
        // la primera fila es un título si hay más filas y es corta y sin números (p. ej. «Condiciones»)
        const titulo = h.filas.length > 1 && h.filas[0].every(c => c.length <= 30 && !/\d/.test(c));
        h.filas.slice(titulo ? 1 : 0).forEach(f => dato(f.filter(Boolean).join(' · ')));
      }
    }
  } else if (leido.tipo === 'texto') {
    const lineas = leido.texto.split(/\r?\n/).map(celda).filter(Boolean);
    for (const l of lineas) {
      // solo cuenta como precio lo que lo parece: con $, B/. o decimales (no «de 7 a 7»)
      const [p] = /\$|B\/\.|\d[.,]\d{2}\b/.test(l) ? leerLista(l) : [];
      if (p?.precio && p.nombre) r.productos.push({ nombre: p.nombre, precio: p.precio, detalle: '' }); else dato(l);
    }
  }
  const vistos = new Set();
  r.productos = r.productos.filter(p => !vistos.has(p.nombre.toLowerCase()) && vistos.add(p.nombre.toLowerCase())).slice(0, 300);
  r.memoria = r.memoria.slice(0, 60);
  return r;
}
