/* «Enséñale a tu bot con tus documentos» (Bot → Lo que sabe tu bot): lee en el navegador lo que sube el negocio.
   - Excel (.xlsx, .xls) y CSV: con SheetJS (se baja solo cuando hace falta) → una tabla por hoja y su texto.
   - Word (.docx): el texto del documento (con las tablas fila por fila).  - Texto (.txt, .md): tal cual.
   - PDF y fotos (JPG, PNG, WebP): en base64; solo la IA del servidor los puede leer (función bot-leer). Las fotos
     se achican antes de enviarlas (lado mayor de 2000 px, JPG).
   Límites: hasta MAX_ARCHIVOS por vez, 15 MB por archivo, unos 4 MB por PDF y MAX_TEXTO caracteres de texto.
   lecturaLocal() saca productos y datos de una tabla o un texto sin IA: para la demostración y para cuando la IA
   no está activada. Nada se guarda aquí: la pantalla muestra lo encontrado y el dueño elige qué agregar. */
export const SHEETJS = new URL('../vendor/sheetjs/xlsx.mjs?v=0.20.3', import.meta.url).href;   // SheetJS guardado en vendor/
export const ACEPTA = '.pdf,.docx,.xlsx,.xls,.csv,.json,.txt,.md,.jpg,.jpeg,.png,.webp';
export const MAX_ARCHIVOS = 5;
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
  if (ext === 'txt' || ext === 'md') return recortar({ nombre, tipo: 'texto', texto: (await archivo.text()).trim() });
  if (ext === 'json') return leerJson(nombre, await archivo.text());
  if (ext === 'docx') return recortar({ nombre, tipo: 'texto', texto: await textoDeDocx(await archivo.arrayBuffer()) });
  if (['jpg', 'jpeg', 'png', 'webp'].includes(ext)) return { nombre, tipo: 'imagen', ...(await fotoChica(archivo)) };
  if (ext === 'doc') throw new Error(`«${nombre}» es un Word antiguo (.doc): guárdalo como .docx o PDF y súbelo otra vez.`);
  if (ext === 'heic' || ext === 'heif') throw new Error(`«${nombre}» es una foto HEIC del iPhone: envíala como JPG (en el iPhone: Compartir → Opciones → Más compatible).`);
  if (!['xlsx', 'xls', 'csv'].includes(ext)) throw new Error(`«${nombre}» no se puede leer. Sube PDF, Word (.docx), Excel, CSV, fotos (JPG, PNG) o texto.`);
  let XLSX;
  try { XLSX = await import(SHEETJS); } catch (_) { throw new Error('No se pudo cargar el lector de Excel. Revisa tu conexión e inténtalo otra vez.'); }
  // las fechas de Excel salen como AAAA-MM-DD (sin confundir día y mes)
  const libro = ext === 'csv' ? XLSX.read(await archivo.text(), { type: 'string' }) : XLSX.read(await archivo.arrayBuffer(), { type: 'array', cellDates: true });
  const hojas = libro.SheetNames.map(n => ({
    nombre: n,
    filas: XLSX.utils.sheet_to_json(libro.Sheets[n], { header: 1, raw: false, defval: '', blankrows: false, dateNF: 'yyyy-mm-dd' })
      .map(f => f.map(celda)).filter(f => f.some(Boolean)),
  })).filter(h => h.filas.length);
  if (!hojas.length) throw new Error('El archivo no tiene datos.');
  const texto = hojas.map(h => `${hojas.length > 1 ? `Hoja «${h.nombre}»:\n` : ''}${h.filas.map(f => f.join(' | ')).join('\n')}`).join('\n\n');
  return recortar({ nombre, tipo: 'tabla', texto, hojas });
}

// JSON (lo que exportan muchos sistemas): una lista de registros → tabla (una columna por campo); si no, como texto.
function leerJson(nombre, texto) {
  let d; try { d = JSON.parse(texto); } catch (_) { throw new Error(`«${nombre}» no es un JSON válido.`); }
  // la lista puede venir sola o dentro de un objeto ({ "ventas": [ … ] }, { "data": [ … ] })
  const lista = Array.isArray(d) ? d : Object.values(d || {}).find(v => Array.isArray(v) && v.length && typeof v[0] === 'object');
  if (Array.isArray(lista) && lista.length && lista.every(x => x && typeof x === 'object' && !Array.isArray(x))) {
    const plano = (o, pre = '') => Object.entries(o).flatMap(([k, v]) => v && typeof v === 'object' && !Array.isArray(v) ? plano(v, `${pre}${k}.`) : [[`${pre}${k}`, Array.isArray(v) ? v.join(', ') : v]]);
    const filasObj = lista.slice(0, 20000).map(x => Object.fromEntries(plano(x)));
    const cab = [...new Set(filasObj.flatMap(Object.keys))];
    const filas = [cab, ...filasObj.map(o => cab.map(k => celda(o[k])))];
    return recortar({ nombre, tipo: 'tabla', texto: filas.map(f => f.join(' | ')).join('\n'), hojas: [{ nombre: 'JSON', filas }] });
  }
  return recortar({ nombre, tipo: 'texto', texto: JSON.stringify(d, null, 1) });
}
// Word (.docx) es un ZIP: se busca word/document.xml en el directorio central y se descomprime con el navegador.
async function textoDeDocx(buf) {
  const v = new DataView(buf), u8 = new Uint8Array(buf), dec = new TextDecoder();
  let fin = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) if (v.getUint32(i, true) === 0x06054b50) { fin = i; break; }
  if (fin < 0) throw new Error('Ese Word no se pudo abrir. Guárdalo otra vez como .docx o PDF.');
  let p = v.getUint32(fin + 16, true);
  for (let k = 0, n = v.getUint16(fin + 10, true); k < n; k++) {
    const metodo = v.getUint16(p + 10, true), largo = v.getUint32(p + 20, true), lnom = v.getUint16(p + 28, true);
    const nombre = dec.decode(u8.subarray(p + 46, p + 46 + lnom));
    if (nombre === 'word/document.xml') {
      const local = v.getUint32(p + 42, true), ini = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
      const datos = u8.subarray(ini, ini + largo);
      const xml = metodo === 0 ? dec.decode(datos) : await new Response(new Blob([datos]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      const ent = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
      // tablas: cada celda en una sola línea y las celdas de una fila separadas por « | »
      return xml.replace(/<w:tc\b[\s\S]*?<\/w:tc>/g, c => c.replace(/<\/w:p>/g, ' ').replace(/<\/w:tc>$/, ' | ')).replace(/( \| )+(\s*<\/w:tr>)/g, '$2')
        .replace(/<\/w:tr>|<\/w:p>|<w:br\/>/g, '\n').replace(/<w:tab\/>/g, ' ')
        .replace(/<[^>]+>/g, '').replace(/&(amp|lt|gt|quot|apos);/g, (_, e) => ent[e]).replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    }
    p += 46 + lnom + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  throw new Error('Ese Word no tiene texto que leer.');
}
// Fotos: se achican (lado mayor de 2000 px) y se mandan como JPG, para que pesen poco y quepan en el límite de la IA.
async function fotoChica(archivo) {
  let img;
  try { img = await createImageBitmap(archivo); } catch (_) { throw new Error(`No se pudo abrir la foto «${archivo.name}». Envíala como JPG o PNG.`); }
  const k = Math.min(1, 2000 / Math.max(img.width, img.height));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.round(img.width * k); lienzo.height = Math.round(img.height * k);
  const g = lienzo.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, lienzo.width, lienzo.height); g.drawImage(img, 0, 0, lienzo.width, lienzo.height);
  const datos = lienzo.toDataURL('image/jpeg', 0.85).split(',')[1] || '';
  if (datos.length > 6_000_000) throw new Error(`La foto «${archivo.name}» es muy grande.`);
  return { imagen: datos, media_type: 'image/jpeg' };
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
