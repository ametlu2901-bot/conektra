// Convierte lo que traiga la persona en filas. Sin pantalla (salvo leerArchivo): se prueba en pruebas/leer.test.js.

const texto = c => String(c ?? '').trim();

/** Parte una línea respetando las comillas. */
function partir(linea, sep) {
  const celdas = [''];
  let comillas = false;
  for (let i = 0; i < linea.length; i++) {
    const c = linea[i];
    if (c === '"' && (comillas || !celdas.at(-1).trim())) {
      if (comillas && linea[i + 1] === '"') { celdas[celdas.length - 1] += '"'; i++; }
      else comillas = !comillas;
    } else if (c === sep && !comillas) celdas.push('');
    else celdas[celdas.length - 1] += c;
  }
  return celdas.map(c => c.trim());
}

/** Lista pegada: busca con qué viene separada. Si no hay separador, queda en una sola columna. */
export function tablaDeTexto(entrada) {
  const lineas = entrada.split(/\r?\n/).filter(l => l.trim());
  const sep = ['\t', ';', '|', ','].find(s => lineas.filter(l => l.includes(s)).length >= Math.max(2, lineas.length * .6));
  return sep ? lineas.map(l => partir(l, sep)) : lineas.map(l => [l.trim()]);
}

/** Muchos Excel traen el nombre de la empresa o la fecha arriba: busca dónde están los títulos de verdad. */
export function filaTitulos(filas) {
  const letras = filas.slice(0, 15).map(f => f.filter(c => texto(c) && !/^(B\/\.)?[-$\s\d.,/:]+$/.test(texto(c))).length);
  const minimo = Math.max(2, Math.ceil(Math.max(0, ...letras) * .75));
  return Math.max(0, letras.findIndex(n => n >= minimo));
}

/** Un JSON cualquiera: encuentra la lista y arma columnas con sus llaves. Devuelve null si no hay lista. */
export function desdeJSON(dato) {
  const buscar = (x, hondo = 0) => {
    if (Array.isArray(x)) return x.length ? x : null;
    if (!x || typeof x !== 'object' || hondo > 3) return null;
    return Object.values(x).map(v => buscar(v, hondo + 1)).filter(Boolean).sort((a, b) => b.length - a.length)[0] ?? null;
  };
  const lista = buscar(dato);
  if (!lista) return null;
  if (lista.every(Array.isArray)) return lista.map(f => f.map(texto));
  const plano = (o, antes = '', salida = {}) => {
    for (const [k, v] of Object.entries(o)) {
      const clave = antes ? `${antes} ${k}` : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) plano(v, clave, salida);
      else salida[clave] = Array.isArray(v) ? v.join(', ') : texto(v);
    }
    return salida;
  };
  const objetos = lista.filter(x => x && typeof x === 'object' && !Array.isArray(x)).map(x => plano(x));
  if (!objetos.length) return null;
  const titulos = new Set();
  for (const o of objetos) for (const k of Object.keys(o)) titulos.add(k);
  const columnas = [...titulos];
  return [columnas, ...objetos.map(o => columnas.map(k => o[k] ?? ''))];
}

/** Saca un archivo de dentro de un ZIP (un .docx lo es) usando lo que ya trae el navegador. */
export async function delZip(buffer, ruta) {
  const v = new DataView(buffer), bytes = new Uint8Array(buffer);
  let fin = buffer.byteLength - 22;
  while (fin >= 0 && v.getUint32(fin, true) !== 0x06054b50) fin--;
  if (fin < 0) throw new Error('Ese Word está dañado o no es un .docx.');
  let p = v.getUint32(fin + 16, true);
  for (let i = v.getUint16(fin + 10, true); i > 0; i--) {
    const metodo = v.getUint16(p + 10, true), comprimido = v.getUint32(p + 20, true), real = v.getUint32(p + 24, true);
    const largo = v.getUint16(p + 28, true), extra = v.getUint16(p + 30, true), nota = v.getUint16(p + 32, true), local = v.getUint32(p + 42, true);
    if (new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + largo)) === ruta) {
      if (real > 60e6) throw new Error('El documento es demasiado grande');
      const desde = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
      const datos = bytes.subarray(desde, desde + comprimido);
      if (metodo === 0) return new TextDecoder().decode(datos);
      return new Response(new Blob([datos]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    }
    p += 46 + largo + extra + nota;
  }
  throw new Error('No encontré el contenido del documento');
}

const ENTIDADES = { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' };
const desescapar = s => s.replace(/&(#x?[0-9a-f]+|lt|gt|quot|apos|amp);/gi, (todo, e) =>
  e[0] === '#' ? String.fromCodePoint(parseInt(e.slice(e[1] === 'x' ? 2 : 1), e[1] === 'x' ? 16 : 10)) : ENTIDADES[e] ?? todo);
const parrafos = xml => (xml.match(/<w:p[ >][\s\S]*?<\/w:p>|<w:p\/>/g) ?? []).map(p =>
  desescapar((p.match(/<w:t(?: [^>]*)?>[^<]*<\/w:t>|<w:tab\/>/g) ?? []).map(t => t === '<w:tab/>' ? '\t' : t.replace(/<[^>]+>/g, '')).join('')));

/** Las tablas de un Word. Si no tiene, cada renglón se trata como una lista pegada. */
export function tablasDeWord(xml) {
  const tablas = (xml.match(/<w:tbl>[\s\S]*?<\/w:tbl>/g) ?? []).map(t => (t.match(/<w:tr[ >][\s\S]*?<\/w:tr>/g) ?? [])
    .map(f => (f.match(/<w:tc>[\s\S]*?<\/w:tc>/g) ?? []).map(c => parrafos(c).join(' ').trim())));
  if (!tablas.length) return tablaDeTexto(parrafos(xml).join('\n'));
  const porAncho = new Map();                               // una tabla partida en varias páginas se junta
  for (const t of tablas) {
    if (!t.length) continue;
    const ancho = t[0].length, junta = porAncho.get(ancho);
    if (!junta) porAncho.set(ancho, [...t]);
    else junta.push(...(t[0].join('|') === junta[0].join('|') ? t.slice(1) : t));
  }
  return [...porAncho.values()].sort((a, b) => b.length - a.length)[0] ?? [];
}

/** El CSV que guarda Excel en Windows no es UTF-8: sin esto «Panamá» llega roto. */
export function decodificar(buffer) {
  const b = new Uint8Array(buffer);
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (_) { return new TextDecoder('windows-1252').decode(b); }
}

/**
 * De una celda vale lo que guarda, no como se ve: un código de barras no es «7.50103E+12» ni un costo de 2.456 es «2».
 * Los ceros a la izquierda de un código y los porcentajes sí se respetan.
 */
export function celdaExacta(celda) {
  let v;
  if (celda?.t === 'd') {
    const d = new Date(Math.round(celda.v.getTime() / 60000) * 60000).toISOString();
    v = d < '1901' ? d.slice(11, 16) : d.slice(0, 10);          // solo hora, o solo fecha
  } else if (celda?.t === 'n' && !/^0[0-9\- ]*0$|%/.test(celda.z ?? '')) v = String(Number(celda.v.toPrecision(15)));
  else return celda;
  celda.t = 's'; celda.v = v;
  delete celda.w; delete celda.z;
  return celda;
}

export const NECESITA_IA = /\.(pdf|png|jpe?g|webp|gif)$/i;

/** Solo en el navegador. Devuelve `{ hojas }`, o `{ ia: true }` si ese archivo solo lo puede leer la IA. */
export async function leerArchivo(archivo) {
  const nombre = archivo.name;
  if (/\.pbix$/i.test(nombre)) throw new Error('Un archivo de Power BI (.pbix) no se puede abrir aquí. En Power BI usa «Exportar datos» y sube ese Excel o CSV.');
  if (/\.(heic|heif)$/i.test(nombre)) throw new Error('Esa foto está en formato HEIC. Guárdala o envíala como JPG y súbela.');
  if (/\.doc$/i.test(nombre)) throw new Error('Ese Word es del formato viejo (.doc). Guárdalo como .docx y súbelo.');
  if (NECESITA_IA.test(nombre)) return { ia: true };
  if (/\.json$/i.test(nombre)) {
    const filas = desdeJSON(JSON.parse((await archivo.text()).replace(/^\ufeff/, '')));
    if (!filas) throw new Error('Ese JSON no trae ninguna lista de productos.');
    return { hojas: [{ nombre, filas }] };
  }
  if (/\.docx$/i.test(nombre)) {
    const filas = tablasDeWord(await delZip(await archivo.arrayBuffer(), 'word/document.xml'));
    if (filas.every(f => f.length < 2)) return { ia: true, texto: filas.join('\n') };
    return { hojas: [{ nombre, filas }] };
  }
  const XLSX = await import('../vendor/sheetjs/xlsx.mjs?v=0.20.3');
  const libro = /\.(csv|tsv|txt)$/i.test(nombre) ? XLSX.read(decodificar(await archivo.arrayBuffer()), { type: 'string', raw: true })
    : XLSX.read(await archivo.arrayBuffer(), { type: 'array', cellDates: true, cellNF: true });
  for (const hoja of Object.values(libro.Sheets))
    for (const [ref, celda] of Object.entries(hoja)) if (ref[0] !== '!') celdaExacta(celda);
  const hojas = libro.SheetNames.map(h => ({ nombre: h, filas: XLSX.utils.sheet_to_json(libro.Sheets[h], { header: 1, raw: false, defval: '', blankrows: false }) }))
    .filter(h => h.filas.length);
  return { hojas };
}
