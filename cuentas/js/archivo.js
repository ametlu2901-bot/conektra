/* Lee en el navegador lo que sube la persona. La IA solo recibe PDF, imágenes y texto: todo lo demás se convierte aquí.
   - Excel, OpenDocument (.ods), CSV y TSV: con SheetJS (se baja solo cuando hace falta) → una tabla por hoja y su texto.
   - Word (.docx) y OpenDocument (.odt): el texto (tablas fila por fila); si solo traen una foto pegada, la foto.
   - XML (factura electrónica), HTML, texto y JSON: como texto. Se acepta Latin-1 (CSV de Excel en Windows).
   - PDF: tal cual (con contraseña no se puede). Fotos: se achican (lado mayor de 2000 px) y van como JPG.
   - ZIP: se abre y se lee lo de adentro (desempacar).
   Límites: hasta MAX_ARCHIVOS por vez, 15 MB por archivo, unos 4 MB por PDF y MAX_TEXTO caracteres de texto.
   lecturaLocal() saca productos y datos de una tabla o un texto sin IA. Nada se guarda aquí. */
import { abrirZip } from './zip.js?v=3582d010';

export const SHEETJS = new URL('../vendor/sheetjs/xlsx.mjs?v=0.20.3', import.meta.url).href;   // SheetJS guardado en vendor/
export const TABLAS = ['xlsx', 'xls', 'xlsm', 'xlsb', 'ods', 'csv', 'tsv'];
const FOTOS = ['jpg', 'jpeg', 'jfif', 'png', 'webp', 'gif', 'bmp', 'avif'];
// HEIC y TIFF no se ofrecen en el selector (así el iPhone convierte solo a JPG); si llegan, se intenta abrirlos
const FOTOS_RARAS = ['heic', 'heif', 'tif', 'tiff'];
const LEIBLES = ['pdf', 'docx', 'odt', ...TABLAS, 'json', 'xml', 'html', 'htm', 'txt', 'md', ...FOTOS, ...FOTOS_RARAS];
const puntos = lista => lista.map(e => '.' + e).join(',');
export const ACEPTA = puntos([...LEIBLES.filter(e => !FOTOS_RARAS.includes(e)), 'zip']);
/** Para «Ventas» y «Banco», que importan tablas. */
export const ACEPTA_TABLAS = puntos([...TABLAS, 'json', 'zip']);
const MIME = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', jfif: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
export const MAX_ARCHIVOS = 5;
export const MAX_TEXTO = 60000;            // lo mismo que acepta el servidor (ia.ts)
const MAX_PDF_BYTES = 4_400_000;           // en base64 queda por debajo de los 6 MB del servidor
const MAX_ARCHIVO = 15_000_000;

const extension = n => (String(n).split('.').pop() || '').toLowerCase();
const celda = v => String(v ?? '').replace(/\s+/g, ' ').trim();
export const esTablaArchivo = nombre => TABLAS.includes(extension(nombre));
/** Los zip se cambian por lo que traen adentro. Si vienen el PDF y el XML de la misma factura, el XML sobra. */
export async function desempacar(lista) {
  let archivos = []; const notas = [];
  for (const a of [...lista]) {
    if (extension(a.name) !== 'zip') { archivos.push(a); continue; }
    if (a.size > MAX_ARCHIVO) { notas.push(`«${a.name}»: el zip es muy grande (hasta 15 MB).`); continue; }
    let dentro;
    try { dentro = await abrirZip(new Uint8Array(await a.arrayBuffer())); } catch (_) { notas.push(`«${a.name}»: no se pudo abrir ese zip. Si tiene contraseña, sácale los archivos y súbelos.`); continue; }
    const utiles = dentro.filter(x => !/(^|\/)(\.|__MACOSX)/.test(x.nombre) && LEIBLES.includes(extension(x.nombre)));
    if (!utiles.length) notas.push(`«${a.name}»: ese zip no trae archivos que se puedan leer.`);
    for (const x of utiles) archivos.push(new File([x.bytes], x.nombre.split('/').pop(), { type: MIME[extension(x.nombre)] || '' }));
  }
  const sinExt = n => String(n).replace(/\.[^.]+$/, '').toLowerCase();
  const conPdf = new Set(archivos.filter(a => extension(a.name) === 'pdf').map(a => sinExt(a.name)));
  archivos = archivos.filter(a => !(extension(a.name) === 'xml' && conPdf.has(sinExt(a.name))));
  return { archivos, notas };
}
/** El texto de un archivo: UTF-8, UTF-16 o Latin-1 (así salen los CSV de Excel y de varios bancos). */
async function textoDe(archivo) {
  const bytes = new Uint8Array(await archivo.arrayBuffer());
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch (_) { return new TextDecoder('windows-1252').decode(bytes); }
}
/** XML sin la firma digital ni los bloques en base64: la IA no los necesita y ocupan casi todo. */
export function limpiarXml(t) {
  return String(t).replace(/<((?:[\w-]+:)?Signature)[\s>][\s\S]*?<\/\1>/g, '').replace(/[A-Za-z0-9+/=]{300,}/g, '…').replace(/>\s+</g, '>\n<').trim();
}
const ENTIDADES = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Ntilde: 'Ñ' };
export function textoDeHtml(t) {
  return String(t).replace(/<(script|style|head)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<\/t[dh]>/gi, ' | ').replace(/<\/(tr|p|div|li|h[1-6]|table)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(+n, 0x10ffff))).replace(/&(\w+);/g, (m, e) => ENTIDADES[e] ?? m)
    .replace(/[ \t]{2,}/g, ' ').replace(/ ?\| ?\n/g, '\n').replace(/\s*\n\s*/g, '\n').trim();
}
/** Un PDF con contraseña o permisos cifrados lleva «/Encrypt n 0 R» al final: la IA no lo abre. */
export const pdfProtegido = bytes => /\/Encrypt\s+\d+\s+\d+\s+R/.test(new TextDecoder('latin1').decode(bytes));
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
    if (pdfProtegido(new Uint8Array(await archivo.arrayBuffer()))) throw new Error(`«${nombre}» está protegido y la IA no puede abrirlo. Ábrelo, usa Imprimir → Guardar como PDF y súbelo otra vez.`);
    return { nombre, tipo: 'pdf', pdf: await base64(archivo) };
  }
  if (ext === 'txt' || ext === 'md') return recortar({ nombre, tipo: 'texto', texto: (await textoDe(archivo)).trim() });
  if (ext === 'json') return leerJson(nombre, await textoDe(archivo));
  if (ext === 'xml') return recortar({ nombre, tipo: 'texto', texto: limpiarXml(await textoDe(archivo)) });
  if (ext === 'html' || ext === 'htm') return recortar({ nombre, tipo: 'texto', texto: textoDeHtml(await textoDe(archivo)) });
  if (ext === 'docx' || ext === 'odt') return leerDocumento(nombre, await archivo.arrayBuffer());
  if (FOTOS.includes(ext) || FOTOS_RARAS.includes(ext)) return { nombre, tipo: 'imagen', ...(await fotoChica(archivo)) };
  if (ext === 'doc') throw new Error(`«${nombre}» es un Word antiguo (.doc): guárdalo como .docx o PDF y súbelo otra vez.`);
  if (!TABLAS.includes(ext)) throw new Error(`«${nombre}» no se puede leer. Sube PDF, fotos, Word, Excel, CSV, XML, texto o un zip con esos archivos.`);
  let XLSX;
  try { XLSX = await import(SHEETJS); } catch (_) { throw new Error('No se pudo cargar el lector de Excel. Revisa tu conexión e inténtalo otra vez.'); }
  // las fechas de Excel salen como AAAA-MM-DD (sin confundir día y mes)
  const libro = ext === 'csv' || ext === 'tsv' ? XLSX.read(await textoDe(archivo), { type: 'string' }) : XLSX.read(await archivo.arrayBuffer(), { type: 'array', cellDates: true });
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
// Word (.docx) y OpenDocument (.odt) son un zip con el texto en un XML.
async function leerDocumento(nombre, buf) {
  const odt = extension(nombre) === 'odt';
  let partes;
  try { partes = await abrirZip(new Uint8Array(buf)); } catch (_) { throw new Error(`«${nombre}» no se pudo abrir. Guárdalo otra vez, o como PDF.`); }
  const doc = partes.find(p => p.nombre === (odt ? 'content.xml' : 'word/document.xml'));
  const texto = doc ? textoDeXmlDoc(new TextDecoder().decode(doc.bytes)) : '';
  // casi sin texto pero con una foto pegada (una factura fotografiada dentro del Word): se lee la foto más grande
  if (texto.length < 40) {
    const foto = partes.filter(p => /^(word\/media|Pictures)\/.+\.(png|jpe?g|gif|bmp|webp)$/i.test(p.nombre)).sort((a, b) => b.bytes.length - a.bytes.length)[0];
    if (foto) return { nombre, tipo: 'imagen', ...(await fotoChica(new File([foto.bytes], foto.nombre.split('/').pop()))) };
  }
  if (!texto) throw new Error(`«${nombre}» no tiene texto que leer.`);
  return recortar({ nombre, tipo: 'texto', texto });
}
export function textoDeXmlDoc(xml) {
  const ent = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  // tablas: cada celda en una sola línea y las celdas de una fila separadas por « | »
  return xml.replace(/<w:tc\b[\s\S]*?<\/w:tc>/g, c => c.replace(/<\/w:p>/g, ' ').replace(/<\/w:tc>$/, ' | '))
    .replace(/<table:table-cell\b[^>]*?(?:\/>|>[\s\S]*?<\/table:table-cell>)/g, c => c.replace(/<\/text:[ph]>/g, ' ') + ' | ')
    .replace(/( \| )+(\s*<\/(w:tr|table:table-row)>)/g, '$2')
    .replace(/<\/(w:tr|w:p|table:table-row|text:p|text:h)>|<(w:br|text:line-break)\/>/g, '\n').replace(/<(w:tab|text:tab)\/>|<text:s\b[^>]*\/>/g, ' ')
    .replace(/<[^>]+>/g, '').replace(/&(amp|lt|gt|quot|apos);/g, (_, e) => ent[e]).replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
// Fotos: se achican (lado mayor de 2000 px) y se mandan como JPG, para que pesen poco y quepan en el límite de la IA.
async function fotoChica(archivo) {
  let img;
  try { img = await createImageBitmap(archivo); } catch (_) { throw new Error(FOTOS_RARAS.includes(extension(archivo.name)) ? `«${archivo.name}»: este navegador no abre fotos ${extension(archivo.name).toUpperCase()}. Envíala como JPG (en el iPhone: Compartir → Opciones → Más compatible).` : `No se pudo abrir la foto «${archivo.name}». Envíala como JPG o PNG.`); }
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
