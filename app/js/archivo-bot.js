/* «Enséñale a tu bot con tus documentos» (Bot → Lo que sabe tu bot): lee en el navegador lo que sube el negocio.
   - Excel (.xlsx, .xls) y CSV: con SheetJS (se baja solo cuando hace falta) → una tabla por hoja y su texto.
   - Word (.docx): el texto del documento (con las tablas fila por fila).  - Texto (.txt, .md): tal cual.
   - JSON: una lista de productos ([{ "nombre": …, "precio": … }], también dentro de un objeto) se lee como tabla;
     cualquier otro JSON, como texto.
   - PDF y fotos (JPG, PNG, WebP): en base64; solo la IA del servidor los puede leer (función bot-leer). Las fotos
     se achican antes de enviarlas (lado mayor de 2000 px, JPG).
   Límites: hasta MAX_ARCHIVOS por vez, 15 MB por archivo, unos 4 MB por PDF y MAX_TEXTO caracteres de texto.
   lecturaLocal() saca productos y datos de una tabla o un texto sin IA: para la demostración y para cuando la IA
   no está activada. Nada se guarda aquí: la pantalla muestra lo encontrado y el dueño elige qué agregar. */
const SHEETJS = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs';
export const ACEPTA = '.pdf,.docx,.xlsx,.xls,.csv,.json,.txt,.md,.jpg,.jpeg,.png,.webp';
/** Lo que acepta «Subir catálogo» en Productos y precios. */
export const ACEPTA_CATALOGO = '.pdf,.docx,.xlsx,.xls,.csv,.json';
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
  if (!['xlsx', 'xls', 'csv'].includes(ext)) throw new Error(`«${nombre}» no se puede leer. Sube PDF, Word (.docx), Excel, CSV, JSON, fotos (JPG, PNG) o texto.`);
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

// JSON: la primera lista de objetos que encuentre (la raíz o dentro de un objeto, p. ej. { "productos": [ … ] }) es
// una tabla con una columna por clave (las claves de adentro, como «precio.normal», también). Si no hay lista, texto.
function leerJson(nombre, crudo) {
  let datos;
  try { datos = JSON.parse(crudo.replace(/^\uFEFF/, '')); } catch (_) { throw new Error(`«${nombre}» no es un JSON válido. Revísalo o súbelo como Excel o CSV.`); }
  const esObjeto = o => o && typeof o === 'object' && !Array.isArray(o);
  const buscar = (v, nivel = 0) => {
    if (Array.isArray(v) && v.some(x => esObjeto(x) || typeof x !== 'object')) return v;
    if (!esObjeto(v) || nivel > 3) return null;
    for (const x of Object.values(v)) { const l = buscar(x, nivel + 1); if (l) return l; }
    return null;
  };
  const lista = buscar(datos);
  if (!lista?.length) return recortar({ nombre, tipo: 'texto', texto: JSON.stringify(datos, null, 1) });
  const plano = (o, pre = '', fuera = {}) => {
    for (const [k, v] of Object.entries(o)) {
      if (esObjeto(v)) plano(v, `${pre}${k}.`, fuera);
      else fuera[pre + k] = Array.isArray(v) ? v.map(x => (typeof x === 'object' ? JSON.stringify(x) : x)).join(', ') : v;
    }
    return fuera;
  };
  const filas = lista.slice(0, 2000).map(x => (esObjeto(x) ? plano(x) : { valor: x }));
  const cab = [...new Set(filas.flatMap(Object.keys))];
  const hojas = [{ nombre: 'JSON', filas: [cab, ...filas.map(f => cab.map(c => celda(f[c])))].filter(f => f.some(Boolean)) }];
  if (hojas[0].filas.length < 2) throw new Error('El archivo no tiene datos.');
  return recortar({ nombre, tipo: 'tabla', texto: hojas[0].filas.map(f => f.join(' | ')).join('\n'), hojas });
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
// Sin IA se reconoce lo evidente de cada línea; lo que no encaja queda como «dato» para que el dueño lo revise.
const RE_DIAS = /\b(lunes|martes|miercoles|jueves|viernes|sabados?|domingos?|feriados|todos los dias|lun|mie|jue|vie|sab|dom)\b/;
const RE_HORA = /\d{1,2}(:\d{2})?\s*(a\.?\s?m\b|p\.?\s?m\b|hrs?\b)|\bde \d{1,2}(:\d{2})? a \d{1,2}/;
const RE_DIRECCION = /^(direccion|estamos en|ubicados? en|nos encuentras? en)\b|\b(local \d+|avenida|ave\.|calle \d+|via [a-z]+|edificio|plaza|mall)\b/;
const RE_ENTREGA = /\b(delivery|entregas?|envios?|domicilio|enviamos|entregamos)\b/;
const RE_PAGO = /\b(yappy|transferencia|ach|cuenta de (ahorros?|banco)|cuenta corriente|efectivo|enlace de pago)\b/;
const RE_GARANTIA = /\b(garantia|devolucion(es)?|reembolsos?|cambios? (de|hasta|con))\b/;
const RE_PROMO = /\b(promo(cion(es)?)?|descuento|oferta|2x1|3x2|combo)\b/;
const despuesDe = l => (l.includes(':') && l.indexOf(':') < 30 ? l.slice(l.indexOf(':') + 1) : l).trim();
const sinPunto = t => t.replace(/(?<![ap]\. ?m)[.\s]+$/i, '');   // «8 a. m. a 6 p. m.» conserva su punto
/** Lee las líneas de un texto sin IA y las reparte en las secciones. */
function repartir(lineas, leerLista, r) {
  const local = { nombre: '', direccion: '', horario: '', mapa: '' };
  const envio = { hay: '', zonas: '', costo: '', tiempo: '', minimo: '' };
  const memoria = (tipo, texto) => r.memoria.push({ tipo, texto: celda(texto).slice(0, 400), vence: '', contradice: '' });
  // una frase puede traer varias cosas: «El corte cuesta $12 y abrimos de lunes a sábado de 9 a 6»
  const frases = lineas.flatMap(l => l.split(/(?<=[^.\s]{3}[.;!])\s+(?=[A-ZÁÉÍÓÚÑ¿¡])|\s+y\s+(?=(?:abrimos|atendemos|estamos|aceptamos|hacemos|no hacemos)\b)|,\s+(?=(?:abrimos|atendemos|estamos|aceptamos|hacemos|no hacemos)\b)|\s+y\s+(?=(?:el|la|los|las)\s+[^,;.$]{2,40}?\s+(?:cuesta|cuestan|vale|valen)\b)/i));
  for (const l of frases) {
    const t = sinAcentos(l), dinero = /\$|b\/\./.test(t);
    const mapa = l.match(/https?:\/\/(maps\.|goo\.gl\/maps|maps\.app|www\.google\.[a-z.]+\/maps)\S*/i)?.[0];
    if (mapa) { local.mapa ||= mapa; continue; }
    if (RE_PAGO.test(t)) {
      const tipo = /yappy/.test(t) ? 'yappy' : /transferencia|ach|cuenta/.test(t) ? 'banco' : /enlace/.test(t) ? 'enlace' : 'efectivo';
      const titulo = { yappy: 'Yappy', banco: 'Transferencia bancaria', enlace: 'Enlace de pago', efectivo: 'Efectivo' }[tipo];
      r.pagos.push({ tipo, titulo, detalle: celda(l).slice(0, 300) }); continue;
    }
    if (RE_GARANTIA.test(t)) { memoria('garantia', l); continue; }
    if (RE_PROMO.test(t)) { memoria('promocion', l); continue; }
    if (RE_ENTREGA.test(t)) {
      if (/\bno (hacemos|tenemos|ofrecemos|manejamos)\b/.test(t)) envio.hay = 'no';
      else {
        envio.hay ||= 'si';
        const resto = celda(despuesDe(l)).slice(0, 120);
        if (/zonas?|llegamos|cubrimos/.test(t)) envio.zonas ||= resto;
        else if (dinero || /gratis|costo/.test(t)) envio.costo ||= resto;
        else if (/minutos|horas/.test(t)) envio.tiempo ||= resto;
      }
      continue;
    }
    const dichos = [...l.matchAll(/(?:^|[,;] |\b(?:y|e) )(?:(?:el|la|un|una|los|las) )?([^,;$]{2,60}?) (?:cuesta|cuestan|vale|valen|sale en|está en)\s+((?:B\/\.?\s*|\$\s*)?\d{1,6}(?:[.,]\d{1,2})?)/gi)];
    if (dichos.length) {
      for (const [, nombre, precio] of dichos) r.productos.push({ nombre: celda(nombre).replace(/^./, c => c.toUpperCase()).slice(0, 80), precio: '$' + precio.replace(/[^\d.,]/g, '').replace(/^\./, '').replace(',', '.'), detalle: '' });
      continue;
    }
    // solo cuenta como precio lo que lo parece: con $, B/. o decimales (no «de 7 a 7»)
    const [p] = dinero || /\d[.,]\d{2}\b/.test(l) ? leerLista(l) : [];
    if (p?.precio && p.nombre) { r.productos.push({ nombre: p.nombre, precio: p.precio, detalle: '' }); continue; }
    if (/horario|abrimos|atendemos/.test(t) || (RE_DIAS.test(t) && RE_HORA.test(t))) { local.horario ||= sinPunto(celda(despuesDe(l).replace(/^(abrimos|atendemos)\s+(de\s+)?/i, ''))).slice(0, 160); continue; }
    if (RE_DIRECCION.test(t)) { local.direccion ||= sinPunto(celda(despuesDe(l).replace(/^(estamos|ubicados?|nos encuentras?)\s+en\s+/i, ''))).slice(0, 200); continue; }
    memoria(/\b(abono|anticipacion|cancel|requisito|minimo)\b/.test(t) ? 'regla' : 'dato', l);
  }
  if (local.direccion || local.horario || local.mapa) r.sucursales.push(local);
  if (Object.values(envio).some(Boolean)) r.delivery.push(envio);
}
/**
 * Saca lo que se pueda sin IA. Tablas con columnas de nombre y precio → productos; el resto, filas como datos de la
 * memoria. Texto: cada línea va a la sección que se reconoce (precios, horario, dirección, entregas, pagos, garantías,
 * promociones) y lo demás queda como dato.
 */
export function lecturaLocal(leido, leerLista) {
  const r = { resumen: '', productos: [], sucursales: [], delivery: [], pagos: [], preguntas: [], memoria: [], local: true };
  const dato = texto => { texto = celda(texto).slice(0, 400); if (texto) r.memoria.push({ tipo: 'dato', texto, vence: '', contradice: '' }); };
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
    repartir(leido.texto.split(/\r?\n/).map(celda).filter(Boolean), leerLista, r);
  }
  r.productos = r.productos.slice(0, 300);
  r.memoria = r.memoria.slice(0, 60);
  return r;
}
