// Lo que se confirma en el POS: un documento por tarea. Se aplica igual en la tablet (también sin internet) y en el
// servidor, que vuelve a revisar todo. La existencia solo cambia con movimientos, y cada documento recuerda los
// suyos para poder anularlo sin borrarlo.
import * as L from './logica.js?v=119';
import { vencidas } from './lotes.js?v=119';
import * as G from './empleados.js?v=119';

/** tipo → [nombre, permiso del POS que pide]. */
export const TIPOS_DOC = {
  recibir: ['Recepción', 'recibir'], despachar: ['Despacho', 'despachar'], trasladar: ['Traslado', 'trasladar'], contar: ['Conteo', 'contar'],
  devolucion: ['Devolución', 'devolucion'], danado: ['Dañado', 'danado'], ajustar: ['Ajuste', 'ajustar'], aviso: ['Aviso al encargado', ''],
  cierre: ['Cierre de turno', 'cerrar'], anular: ['Anulación', 'anular'],
};
export const MOTIVOS_DANADO = ['Roto', 'Golpeado', 'Mojado', 'Vencido', 'Otro'];
export const MODOS_AJUSTE = [['agregar', 'Agregar'], ['quitar', 'Quitar'], ['dejar', 'Dejar en']];
const TOPE = 1e7, LINEAS = 300;
const fino = n => Math.round(n * 1000) / 1000;
const texto = (v, largo) => typeof v === 'string' || typeof v === 'number' ? String(v).trim().slice(0, largo) : '';
const fechaOk = v => /^\d{4}-\d\d-\d\d$/.test(v) ? v : '';
const horaOk = v => /^\d{1,2}:\d\d/.test(v) ? String(v).slice(0, 5) : '';
const fotosDe = v => (Array.isArray(v) ? v : []).filter(id => typeof id === 'string' && /^f[a-z0-9]{1,30}$/.test(id)).slice(0, 4);
const porLlegar = o => o.tipo !== 'consulta' && ['enviado', 'confirmado'].includes(o.estado);
const mayor = (lista, de) => lista.reduce((m, x) => Math.max(m, Number(de(x)) || 0), 0);
const siguiente = (lista, letra) => letra + (1 + mayor(lista, x => String(x.id).slice(letra.length)));
const esta = (E, id) => E.productos.find(p => p.id === id);

/** Lo que puede salir de una bodega: ni lo apartado ni, si es para mandar o despachar, lo vencido. */
export const hayPara = (E, p, bodega, hoy, conVencidos = false) =>
  fino(Math.max(0, L.disponible(E, p, bodega) - (conVencidos ? 0 : vencidas(p, bodega, hoy))));

export const areasDe = (E, bodega) => [...new Set([...(E.areas?.[bodega] ?? []), ...L.lugaresDe(E, bodega)])].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));

/** Lo que llega y falta por recibir. Los productos de un mismo traslado van juntos. */
export function porHacer(E, bodega) {
  const lista = L.porRecibir(E, [bodega]).filter(x => x.lineas.length);
  const juntos = new Map();
  for (const x of lista.filter(x => x.clase === 'traslado')) {
    const doc = E.traslados.find(t => t.id === x.id)?.doc || x.id, ya = juntos.get(doc);
    if (!ya) juntos.set(doc, { ...x, id: doc, lineas: x.lineas.map(l => ({ ...l })) });
    else for (const l of x.lineas) {
      const igual = ya.lineas.find(y => y.productoId === l.productoId);
      if (igual) igual.cantidad = fino(igual.cantidad + l.cantidad); else ya.lineas.push({ ...l });
    }
  }
  return [...lista.filter(x => x.clase !== 'traslado'), ...juntos.values()];
}

/** «hay 0 libres (70 en total, 100 apartados)»: que se entienda por qué no alcanza aunque se vea mercancía. */
export function cuantoHay(E, p, bodega, hoy, conVencidos = false) {
  const libre = hayPara(E, p, bodega, hoy, conVencidos), total = p.stock[bodega] || 0;
  const apartado = L.apartado(E, p.id, bodega), viejo = conVencidos ? 0 : vencidas(p, bodega, hoy);
  if (libre === total || (!apartado && !viejo)) return `hay ${libre}`;
  return `hay ${libre} libres (${total} en total${apartado ? `, ${apartado} apartados` : ''}${viejo ? `, ${viejo} vencidos` : ''})`;
}

/** Las líneas de salida que no alcanzan: para avisar antes de confirmar. */
export function faltantes(E, doc, hoy) {
  const sale = ['despachar', 'trasladar', 'danado'].includes(doc.tipo) || (doc.tipo === 'devolucion' && doc.sentido === 'sale');
  if (!sale) return [];
  const conVencidos = doc.tipo === 'danado' || doc.tipo === 'devolucion';
  return (doc.lineas ?? []).flatMap(l => {
    const p = esta(E, l.productoId), n = L.numero(l.cantidad);
    if (!p || !(n > 0)) return [];
    const hay = hayPara(E, p, doc.bodega, hoy, conVencidos);
    return n > hay ? [{ productoId: p.id, nombre: p.nombre, pide: n, hay, detalle: cuantoHay(E, p, doc.bodega, hoy, conVencidos) }] : [];
  });
}

/** Los permisos que a esta persona le faltan para confirmar: por esos se pide el PIN de otra. */
export function permisosQueFaltan(E, doc, persona, hoy) {
  const pide = [TIPOS_DOC[doc.tipo]?.[1], faltantes(E, doc, hoy).length ? 'sinExistencia' : ''].filter(Boolean);
  return pide.filter(p => !G.puedePos(E, persona, p));
}

// ---------- aplicar ----------
/**
 * Aplica un documento. `tablet` es la que lo manda (su bodega manda sobre lo que diga el documento). Todo o nada:
 * si una línea no se puede, no cambia nada. El mismo `id` dos veces no hace nada la segunda.
 */
export function aplicarDocumento(E, bruto, cuando, tablet = null) {
  G.completarPos(E);
  const id = texto(bruto?.id, 60);
  if (!/^d[\w-]{6,59}$/.test(id)) return { error: 'El documento no trae su número.' };
  const ya = E.documentos.find(d => d.id === id);
  if (ya) return { doc: ya, repetido: true, ...(ya.estado === 'rechazado' && { error: ya.error }) };
  const copia = structuredClone(E);
  const r = hacerDocumento(copia, bruto, id, cuando, tablet);
  if (r.error) return r;
  Object.assign(E, copia);
  return r;
}

/** Lo que el servidor no pudo aplicar queda escrito: nada de lo que se hizo en la bodega se pierde en silencio. */
export function anotarRechazo(E, bruto, error, cuando, tablet) {
  G.completarPos(E);
  const id = texto(bruto?.id, 60);
  if (!/^d[\w-]{6,59}$/.test(id) || E.documentos.some(d => d.id === id) || !Object.hasOwn(TIPOS_DOC, bruto?.tipo)) return null;
  if (E.documentos.filter(d => d.estado === 'rechazado' && d.tablet === tablet?.id && d.fecha === cuando.fecha).length >= RECHAZOS_AL_DIA) return null;
  const persona = E.empleados.find(e => e.id === bruto.persona);
  const doc = { ...ficha(E, bruto, id, cuando, tablet, persona, null), estado: 'rechazado', error,
    lineas: (Array.isArray(bruto.lineas) ? bruto.lineas : []).slice(0, LINEAS).map(l => ({ productoId: texto(l?.productoId, 40), nombre: esta(E, l?.productoId)?.nombre ?? 'Producto', cantidad: texto(l?.cantidad, 20) })) };
  E.documentos.push(doc);
  if (E.bodegas.includes(doc.bodega)) L.avisarEncargado(E, { bodega: doc.bodega, texto: `No entró ${TIPOS_DOC[doc.tipo][0].toLowerCase()} ${doc.numero} de ${doc.quien}: ${error}` }, doc.quien, cuando);
  return doc;
}

const DIAS_ATRAS = 3, RECHAZOS_AL_DIA = 100;
function ficha(E, bruto, id, cuando, tablet, persona, autorizador) {
  const numero = 'D-' + String(1 + mayor(E.documentos, d => d.numero.slice(2))).padStart(4, '0');
  // la fecha la pone la tablet (pudo estar sin internet), pero ni del futuro ni de hace más de unos días
  const suya = fechaOk(bruto.hora?.fecha), atras = (Date.parse(cuando.fecha) - Date.parse(suya)) / 86400000;
  const vale = !!suya && atras >= 0 && atras <= DIAS_ATRAS;
  return {
    id, numero, tipo: bruto.tipo, bodega: tablet?.bodega ?? texto(bruto.bodega, 40),
    persona: persona?.id ?? '', quien: persona ? G.firmaPos(E, persona) : 'Alguien', autorizo: autorizador?.id ?? '', autorizoNombre: autorizador ? G.firmaPos(E, autorizador) : '',
    tablet: tablet?.id ?? '', tabletNombre: tablet?.nombre ?? '',
    hora: { fecha: vale ? suya : cuando.fecha, hora: (vale && horaOk(bruto.hora?.hora)) || cuando.hora }, ...(suya && !vale && { fechaTablet: suya }),
    fecha: cuando.fecha, horaServidor: cuando.hora, estado: 'hecho', revisar: '', nota: texto(bruto.nota, 300), motivo: texto(bruto.motivo, 80), fotos: fotosDe(bruto.fotos),
    lineas: [], efectos: [], anulado: null,
  };
}

function hacerDocumento(E, bruto, id, cuando, tablet) {
  const tipo = texto(bruto.tipo, 20);
  if (!Object.hasOwn(TIPOS_DOC, tipo)) return { error: 'Eso no se puede hacer.' };
  const bodega = tablet?.bodega ?? texto(bruto.bodega, 40);
  if (!E.bodegas.includes(bodega)) return { error: 'Esa bodega ya no existe.' };
  if (tablet && bruto.bodega && bruto.bodega !== bodega && [...E.bodegas, ...(E.archivadas ?? [])].includes(bruto.bodega)) return { error: 'Esta tablet es de otra bodega.' };
  const persona = E.empleados.find(e => e.id === bruto.persona);
  if (!G.entraEn(persona, bodega)) return { error: 'Esa persona ya no trabaja en esta bodega.' };
  const autorizador = bruto.autorizo ? E.empleados.find(e => e.id === bruto.autorizo) : null;
  if (bruto.autorizo && !G.entraEn(autorizador, bodega)) return { error: 'Quien autorizó ya no trabaja en esta bodega.' };
  const permiso = TIPOS_DOC[tipo][1];
  if (permiso && !G.puedePos(E, persona, permiso) && !G.puedePos(E, autorizador, permiso)) return { error: `${persona.nombre} no tiene permiso y nadie lo autorizó.` };

  const doc = ficha(E, bruto, id, cuando, tablet, persona, autorizador);
  const c = { E, bodega, doc, persona, autorizador, cuando: doc.hora, avisos: [],
    firma: frase => doc.autorizo && doc.autorizo !== doc.persona ? `${frase} · autorizó ${doc.autorizoNombre}` : frase };
  if (doc.fechaTablet) c.avisos.push(`la tablet tenía la fecha ${doc.fechaTablet}: se anotó con la de hoy`);
  const error = HACER[tipo](c, bruto);
  if (error) return { error };
  doc.revisar = [...new Set(c.avisos)].join(' · ');
  E.documentos.push(doc);
  if (doc.revisar) L.avisarEncargado(E, { bodega, texto: `Revisa ${doc.numero} de ${doc.quien}: ${doc.revisar}` }, doc.quien, doc.hora);
  return { doc };
}

/** Las líneas ya limpias, o el motivo. `ceros`: en un conteo, cero es una cantidad. */
function lineasDe(E, bruto, { ceros = false } = {}) {
  const lista = Array.isArray(bruto.lineas) ? bruto.lineas : [];
  if (lista.length > LINEAS) return { error: `Son demasiadas líneas. Confirma de ${LINEAS} en ${LINEAS}.` };
  const listas = [], vistos = new Set();
  for (const l of lista) {
    const p = esta(E, l?.productoId);
    if (!p) return { error: 'Uno de los productos ya no existe.' };
    if (vistos.has(p.id)) return { error: `${p.nombre} está dos veces.` };
    vistos.add(p.id);
    const n = L.numero(texto(l.cantidad, 30));
    if (n === null || n < 0 || n > TOPE) return { error: `${p.nombre}: la cantidad no es un número.` };
    if (L.sinPedazos(p.unidad, n)) return { error: `${p.nombre}. ${L.sinPedazos(p.unidad, n)}` };
    if (!ceros && n === 0) continue;
    listas.push({ p, n: fino(n), l });
  }
  return listas.length ? { listas } : { error: 'Anota al menos un producto.' };
}

/** Cambia la existencia, lo deja en el documento (antes y después) y recuerda cómo deshacerlo. */
function cambio(c, p, delta, tipo, frase, lotes = []) {
  const antes = p.stock[c.bodega] || 0;
  const salio = L.cambiar(c.E, p, c.bodega, delta, tipo, c.firma(frase), c.doc.quien, c.cuando, delta > 0 ? lotes : []);
  c.doc.efectos.push({ que: 'stock', productoId: p.id, delta, lotes: delta < 0 ? salio : lotes });
  return { antes, despues: p.stock[c.bodega], salio };
}
const renglon = (c, p, n, x, extra = {}) => c.doc.lineas.push({ productoId: p.id, nombre: p.nombre, unidad: p.unidad || 'unidad', cantidad: n, antes: x.antes, despues: x.despues, ...extra });

/**
 * La tablet dice cuánto había cuando se hizo (pudo estar sin internet). Solo se le cree si la existencia de verdad
 * estuvo en ese número: se desandan los últimos movimientos. Un número inventado no pasa.
 */
function estuvoEn(E, p, bodega, visto) {
  let n = p.stock[bodega] || 0;
  for (let i = E.movimientos.length - 1, mirados = 0; n !== visto && i >= 0 && mirados < 200; i--) {
    const m = E.movimientos[i];
    if (m.productoId !== p.id || m.bodega !== bodega || !m.delta) continue;
    mirados++;
    n = fino(n - m.delta);
  }
  return n === visto;
}

/** Si no alcanza, solo sigue quien puede autorizarlo. */
function alcanza(c, p, n, conVencidos) {
  const hay = hayPara(c.E, p, c.bodega, c.cuando.fecha, conVencidos);
  if (n <= hay) return null;
  if (G.puedePos(c.E, c.autorizador, 'sinExistencia') || G.puedePos(c.E, c.persona, 'sinExistencia')) { c.avisos.push(`salió más ${p.nombre} del que había`); return null; }
  return `No alcanza ${p.nombre}: ${cuantoHay(c.E, p, c.bodega, c.cuando.fecha, conVencidos)}.`;
}

/** Lo que viene en camino, con sus renglones, o null si ya no está por recibir. */
function origenDe(E, clase, id, bodega) {
  if (clase === 'entrega') {
    const a = (E.entregas ?? []).find(a => a.id === id && a.bodega === bodega && a.estado === 'pendiente');
    return a && { x: a, titulo: `${a.numero} de ${a.de}`, mov: 'entrada', renglones: a.lineas };
  }
  if (clase === 'pedido') {
    const o = E.pedidos.find(o => o.id === id && o.bodega === bodega && porLlegar(o));
    return o && { x: o, titulo: `pedido ${o.numero}`, mov: 'compra', renglones: o.lineas };
  }
  if (clase === 'traslado') {
    const ts = E.traslados.filter(t => !t.recibido && t.a === bodega && (t.doc || t.id) === id);
    return ts.length ? { titulo: `traslado desde ${ts[0].de}`, mov: 'recibido', renglones: ts } : null;
  }
  return null;
}

/** De los lotes que salieron, la parte que llega ahora (saltando lo que ya había llegado). */
function porcion(lotes, saltar, n) {
  const partes = [];
  for (const l of lotes ?? []) {
    const fuera = Math.min(saltar, l.cantidad);
    saltar = fino(saltar - fuera);
    const toma = fino(Math.min(l.cantidad - fuera, n));
    if (toma > 0) { partes.push({ ...l, cantidad: toma }); n = fino(n - toma); }
  }
  return partes;
}

function cerrarOrigen(c, clase, o) {
  const { x, renglones } = o, quien = c.doc.quien, fecha = c.cuando.fecha;
  if (clase === 'entrega') {
    for (const l of renglones) l.llego = l.parcial ?? 0;
    Object.assign(x, { estado: 'recibida', recibio: quien, recibidaEn: fecha });
  } else if (clase === 'pedido') {
    for (const l of renglones) if ((l.parcial ?? 0) !== l.cantidad) { l.pedida = l.cantidad; l.cantidad = l.parcial ?? 0; }
    x.propuesta = null;
    x.estadoAntes = x.estado;
    x.estado = 'recibido';
    x.recibidoEn = fecha;
    L.anotarPedido(x, 'recibió', quien, c.cuando);
  } else for (const t of renglones) {
    if ((t.parcial ?? 0) !== t.cantidad) t.llego = t.parcial ?? 0;
    Object.assign(t, { recibido: true, recibio: quien, recibidoEn: fecha });
  }
}

const HACER = {
  recibir(c, bruto) {
    const clase = texto(bruto.origen?.clase, 20), id = texto(bruto.origen?.id, 60);
    const o = origenDe(c.E, clase, id, c.bodega);
    if (!o) return 'Eso ya no está por recibir.';
    const { listas, error } = lineasDe(c.E, bruto);
    if (error) return error;
    const malas = [];
    for (const { p, n, l } of listas) {
      const suyos = o.renglones.filter(r => r.productoId === p.id);
      if (!suyos.length) return `${p.nombre} no venía en ${o.titulo}.`;
      const lote = texto(l.lote, 40), vence = fechaOk(l.vence), antes = p.stock[c.bodega] || 0;
      const pendiente = suyos.reduce((s, r) => s + Math.max(0, L.falta(r)), 0);
      let resto = n;
      for (const [i, r] of suyos.entries()) {
        const toma = fino(i === suyos.length - 1 ? resto : Math.min(resto, Math.max(0, L.falta(r))));   // lo que sobra cae en el último
        if (!(toma > 0)) continue;
        const lotes = clase === 'traslado' ? porcion(r.lotes, r.parcial ?? 0, toma) : lote || vence ? [{ lote, vence, cantidad: toma }] : [];
        cambio(c, p, toma, o.mov, `recibió ${toma} ${p.nombre} en ${c.bodega} (${o.titulo})`, lotes);
        r.parcial = fino((r.parcial ?? 0) + toma);
        c.doc.efectos.push({ que: 'origen', clase, id: clase === 'traslado' ? r.id : o.x.id, productoId: p.id, renglon: o.renglones.indexOf(r), n: toma });
        if (clase === 'pedido') o.x.parcialEn = c.cuando.fecha;
        if (clase === 'pedido' && r.costo > 0) p.costo = r.costo;
        resto = fino(resto - toma);
      }
      const mal = ['Dañado', 'Equivocado'].includes(l.mal) ? l.mal : '';
      if (mal) malas.push({ p, mal, nota: texto(l.nota, 120), foto: fotosDe([l.foto])[0] });
      if (n > pendiente) c.avisos.push(`llegó más ${p.nombre} del esperado`);
      renglon(c, p, n, { antes, despues: p.stock[c.bodega] }, { esperado: pendiente, lote, vence, ...(mal && { mal }), nota: texto(l.nota, 120), ...(l.foto && { foto: fotosDe([l.foto])[0] }) });
    }
    c.doc.origen = { clase, id, titulo: o.titulo };
    const quedan = fino(o.renglones.reduce((s, r) => s + Math.max(0, L.falta(r)), 0));
    c.doc.pendiente = quedan;
    if (clase === 'traslado') cerrarOrigen(c, clase, { ...o, renglones: o.renglones.filter(t => !(L.falta(t) > 0)) });   // cada producto se cierra solo
    else if (quedan === 0) cerrarOrigen(c, clase, o);
    if (malas.length) {
      const fotos = [...malas.map(m => m.foto), ...c.doc.fotos].filter(Boolean).slice(0, 4);
      const r = L.reportarIncidente(c.E, { tipo: malas.some(m => m.mal === 'Dañado') ? 'Mercancía dañada' : 'Llegó equivocado', bodega: c.bodega,
        productoId: malas.length === 1 ? malas[0].p.id : null, fotos,
        detalle: `Al recibir ${o.titulo}. ` + malas.map(m => `${m.p.nombre}: ${m.mal.toLowerCase()}${m.nota ? ` (${m.nota})` : ''}.`).join(' ') }, c.doc.quien, c.cuando);
      if (r.error) return r.error;
      c.doc.efectos.push({ que: 'incidente', id: r.incidente.id });
    }
  },

  despachar(c, bruto) {
    const destino = texto(bruto.destino, 60);
    if (!destino) return 'Escribe a quién o a dónde va.';
    const { listas, error } = lineasDe(c.E, bruto);
    if (error) return error;
    c.doc.destino = destino;
    for (const { p, n, l } of listas) {
      const no = alcanza(c, p, n);
      if (no) return no;
      const x = cambio(c, p, -n, 'entrega', `despachó ${n} ${p.nombre} de ${c.bodega} a ${destino}`);
      L.salio(p, c.cuando.fecha);
      renglon(c, p, n, x, { nota: texto(l.nota, 120) });
    }
  },

  trasladar(c, bruto) {
    const destino = texto(bruto.destino, 40);
    if (!c.E.bodegas.includes(destino) || destino === c.bodega) return 'Elige a qué bodega va.';
    const { listas, error } = lineasDe(c.E, bruto);
    if (error) return error;
    c.doc.destino = destino;
    for (const { p, n, l } of listas) {
      const no = alcanza(c, p, n);
      if (no) return no;
      const x = cambio(c, p, -n, 'traslado', `envió ${n} ${p.nombre} de ${c.bodega} a ${destino}`);
      const id = siguiente(c.E.traslados, 't');
      c.E.traslados.push({ id, productoId: p.id, de: c.bodega, a: destino, cantidad: n, recibido: false, quien: c.doc.quien, fecha: c.cuando.fecha, doc: c.doc.id, ...(x.salio.length && { lotes: x.salio }) });
      c.doc.efectos.push({ que: 'traslado', id });
      renglon(c, p, n, x, { nota: texto(l.nota, 120) });
    }
  },

  contar(c, bruto) {
    const { listas, error } = lineasDe(c.E, bruto, { ceros: true });
    if (error) return error;
    c.doc.area = texto(bruto.area, 40);
    let distintos = 0;
    for (const { p, n, l } of listas) {
      const hay = p.stock[c.bodega] || 0;
      // se compara con lo que veía quien contó: así no se pisa lo que otro movió mientras la tablet no tenía internet
      const visto = L.numero(texto(l.sistema, 30)) ?? hay, cierto = estuvoEn(c.E, p, c.bodega, visto);
      const sistema = cierto ? visto : hay, delta = fino(n - sistema);
      // lo que no cuadra con los movimientos, o dejaría la bodega en negativo, no se aplica solo: lo aprueba alguien
      const aplica = cierto && hay + delta >= 0;
      if (!aplica) c.avisos.push(`el conteo de ${p.nombre} no cuadra con los movimientos: queda por aprobar`);
      else if (visto !== hay) c.avisos.push(`hubo movimientos de ${p.nombre} mientras se contaba`);
      c.E.diferencias = c.E.diferencias.filter(d => !(d.productoId === p.id && d.bodega === c.bodega));
      let x = { antes: hay, despues: hay };
      if (!aplica && n !== hay) {
        distintos++;
        c.E.diferencias.push({ productoId: p.id, bodega: c.bodega, contado: n, sistema: hay, quien: c.doc.quien });
      } else if (aplica && delta !== 0) {
        distintos++;
        c.E.diferencias.push({ productoId: p.id, bodega: c.bodega, contado: n, sistema, corregido: true, quien: c.doc.quien });
        x = cambio(c, p, delta, 'ajuste', `corrigió ${p.nombre} en ${c.bodega} al contar: de ${fino(sistema)} a ${n}`);
      } else if (!(c.bodega in p.stock)) p.stock[c.bodega] = 0;
      renglon(c, p, n, x, aplica ? { sistema, diferencia: delta, nota: texto(l.nota, 120) }
        : { sistema: hay, diferencia: fino(n - hay), porAprobar: n !== hay, nota: texto(l.nota, 120) });
    }
    c.doc.distintos = distintos;
    L.registrar(c.E, { tipo: 'conteo', bodega: c.bodega, frase: c.firma(`contó ${listas.length} ${L.plural(listas.length, 'producto')} en ${c.bodega}${c.doc.area ? ` (${c.doc.area})` : ''}; ${distintos} sin cuadrar`) }, c.doc.quien, c.cuando);
  },

  devolucion(c, bruto) {
    const sentido = bruto.sentido === 'sale' ? 'sale' : bruto.sentido === 'entra' ? 'entra' : '', con = texto(bruto.con, 60);
    if (!sentido) return 'Di si entra o sale.';
    if (!con) return sentido === 'entra' ? 'Escribe quién devuelve.' : 'Escribe a quién se le devuelve.';
    if (!c.doc.motivo) return 'Escribe el motivo.';
    const { listas, error } = lineasDe(c.E, bruto);
    if (error) return error;
    Object.assign(c.doc, { sentido, con });
    for (const { p, n, l } of listas) {
      if (sentido === 'sale') {
        const no = alcanza(c, p, n, true);
        if (no) return no;
      }
      const x = sentido === 'entra'
        ? cambio(c, p, n, 'entrada', `recibió de vuelta ${n} ${p.nombre} en ${c.bodega} de ${con} (${c.doc.motivo})`)
        : cambio(c, p, -n, 'salida', `devolvió ${n} ${p.nombre} de ${c.bodega} a ${con} (${c.doc.motivo})`);
      renglon(c, p, n, x, { nota: texto(l.nota, 120) });
    }
  },

  danado(c, bruto) {
    if (!c.doc.motivo) return 'Elige el motivo.';
    const { listas, error } = lineasDe(c.E, bruto);
    if (error) return error;
    for (const { p, n, l } of listas) {
      const no = alcanza(c, p, n, true);
      if (no) return no;
      const x = cambio(c, p, -n, 'salida', `sacó ${n} ${p.nombre} de ${c.bodega} por dañado (${c.doc.motivo.toLowerCase()})`);
      (c.E.bajas ??= []).push({ fecha: c.cuando.fecha, hora: c.cuando.hora, quien: c.doc.quien, productoId: p.id, bodega: c.bodega, lote: '', vence: '', cantidad: n, motivo: 'Dañado', costo: p.costo, doc: c.doc.id });
      renglon(c, p, n, x, { nota: texto(l.nota, 120), ...(l.foto && { foto: fotosDe([l.foto])[0] }) });
    }
    c.doc.efectos.push({ que: 'baja' });
  },

  ajustar(c, bruto) {
    const modo = texto(bruto.modo, 10);
    if (!MODOS_AJUSTE.some(([m]) => m === modo)) return 'Elige si vas a agregar, quitar o dejar en una cantidad.';
    if (!c.doc.motivo) return 'Escribe el motivo.';
    const { listas, error } = lineasDe(c.E, bruto, { ceros: modo === 'dejar' });
    if (error) return error;
    c.doc.modo = modo;
    for (const { p, n, l } of listas) {
      const hay = p.stock[c.bodega] || 0, dicho = L.numero(texto(l.sistema, 30)) ?? hay;
      const visto = estuvoEn(c.E, p, c.bodega, dicho) ? dicho : hay;
      // «dejar en» nunca deja por debajo de cero
      const delta = fino(modo === 'agregar' ? n : modo === 'quitar' ? -n : Math.max(n - visto, -Math.max(0, hay)));
      if (hay + delta < 0 && !G.puedePos(c.E, c.persona, 'sinExistencia') && !G.puedePos(c.E, c.autorizador, 'sinExistencia')) return `${p.nombre} quedaría en negativo.`;
      const x = delta === 0 ? { antes: hay, despues: hay } : cambio(c, p, delta, 'ajuste', `ajustó ${p.nombre} en ${c.bodega} a ${fino(hay + delta)} (${c.doc.motivo})`);
      renglon(c, p, n, x, { diferencia: delta });
    }
  },

  aviso(c, bruto) {
    const r = L.avisarEncargado(c.E, { bodega: c.bodega, productoId: esta(c.E, bruto.productoId)?.id ?? null, texto: c.doc.nota }, c.doc.quien, c.cuando);
    if (r.error) return r.error;
  },

  cierre(c) {
    const r = resumenTurno(c.E, c.bodega);
    c.doc.resumen = { hechas: r.hechas.length, pendientes: r.pendientes.length, diferencias: r.diferencias };
    L.registrar(c.E, { tipo: 'aviso', bodega: c.bodega, frase: c.firma(`cerró el turno en ${c.bodega}: ${r.hechas.length} ${L.plural(r.hechas.length, 'documento')}${c.doc.nota ? `. ${c.doc.nota}` : ''}`) }, c.doc.quien, c.cuando);
  },

  anular(c, bruto) {
    const d = c.E.documentos.find(d => d.id === bruto.ref && d.bodega === c.bodega);
    if (!d) return 'Ese documento no está.';
    if (!c.doc.motivo) return 'Escribe el motivo.';
    const error = anular(c.E, d, c.doc.motivo, c.doc.quien, c.cuando, c.doc.id);
    if (error) return error;
    c.doc.ref = d.id;
    c.doc.refNumero = d.numero;
  },
};

/** Lo hecho desde el último cierre, lo que falta por recibir y los conteos que no cuadraron. */
export function resumenTurno(E, bodega) {
  const suyos = E.documentos.filter(d => d.bodega === bodega);
  const corte = suyos.map(d => d.tipo).lastIndexOf('cierre');
  const hechas = suyos.slice(corte + 1).filter(d => d.estado === 'hecho' && !['cierre', 'aviso'].includes(d.tipo));
  return { hechas, pendientes: porHacer(E, bodega), diferencias: hechas.reduce((s, d) => s + (d.tipo === 'contar' ? d.distintos ?? 0 : 0), 0),
    anterior: corte >= 0 ? suyos[corte] : null };
}

export const sePuedeAnular = d => d.estado === 'hecho' && !['anular', 'cierre', 'aviso'].includes(d.tipo);

/** Deshace los movimientos de un documento. El original no se borra: queda marcado. */
export function anular(E, d, motivo, quien, cuando, porDoc = '') {
  if (!sePuedeAnular(d)) return d.estado === 'anulado' ? 'Ya estaba anulado.' : 'Eso no se anula.';
  const enviados = d.efectos.filter(x => x.que === 'traslado').map(x => E.traslados.find(t => t.id === x.id));
  if (enviados.some(t => !t || t.recibido || t.parcial)) return `Ya lo recibieron en ${d.destino}. Anula primero esa recepción.`;
  const porque = texto(motivo, 80);
  if (!porque) return 'Escribe el motivo.';
  const entro = new Map();
  for (const x of d.efectos) if (x.que === 'stock') entro.set(x.productoId, fino((entro.get(x.productoId) ?? 0) + x.delta));
  for (const [id, n] of entro) {
    const p = esta(E, id), hay = p?.stock[d.bodega] || 0;
    if (p && n > 0 && hay < n) return `Ya se usó parte de ${p.nombre}: entraron ${n} y quedan ${hay}. Corrígelo con un ajuste.`;
  }
  for (const x of [...d.efectos].reverse()) {
    if (x.que === 'stock') {
      const p = esta(E, x.productoId);
      if (!p) return 'Uno de los productos ya no existe.';
      L.cambiar(E, p, d.bodega, -x.delta, 'anular', `anuló ${d.numero}: ${-x.delta > 0 ? 'vuelven' : 'salen'} ${Math.abs(x.delta)} ${p.nombre} en ${d.bodega} (${porque})`, quien, cuando, x.delta < 0 ? x.lotes ?? [] : []);
    } else if (x.que === 'origen') reabrir(E, x);
    else if (x.que === 'traslado') E.traslados = E.traslados.filter(t => t.id !== x.id);
    else if (x.que === 'baja') E.bajas = (E.bajas ?? []).filter(b => b.doc !== d.id);
    else if (x.que === 'incidente') { const i = E.incidentes.find(i => i.id === x.id); if (i) i.estado = 'anulado'; }
  }
  if (d.tipo === 'contar') E.diferencias = E.diferencias.filter(x => !(x.bodega === d.bodega && d.lineas.some(l => l.productoId === x.productoId)));
  d.estado = 'anulado';
  d.anulado = { quien, fecha: cuando.fecha ?? '', hora: cuando.hora ?? '', motivo: porque, doc: porDoc };
  return null;
}

/** Al anular una recepción, lo que había llegado vuelve a estar por llegar. */
function reabrir(E, x) {
  if (x.clase === 'traslado') {
    const t = E.traslados.find(t => t.id === x.id);
    if (!t) return;
    t.parcial = fino((t.parcial ?? 0) - x.n);
    Object.assign(t, { recibido: false });
    delete t.llego;
    return;
  }
  const o = (x.clase === 'pedido' ? E.pedidos : E.entregas ?? []).find(o => o.id === x.id);
  const l = o?.lineas[x.renglon];
  if (!l) return;
  l.parcial = fino((l.parcial ?? 0) - x.n);
  delete l.llego;
  if (x.clase === 'entrega') Object.assign(o, { estado: 'pendiente', recibio: '', recibidaEn: '' });
  else if (o.estado === 'recibido') {
    for (const r of o.lineas) if (r.pedida !== undefined) { r.cantidad = r.pedida; delete r.pedida; }
    o.estado = o.estadoAntes || 'enviado';
    o.recibidoEn = '';
  }
}

/** Lo que llegó a medias y ya se sabe que no va a llegar más: se cierra con lo que entró. */
export function cerrarPendiente(E, clase, id, bodega, quien, cuando) {
  const o = origenDe(E, clase, id, bodega);
  if (!o) return 'Eso ya no está pendiente.';
  if (!o.renglones.some(r => r.parcial > 0)) return 'Todavía no ha llegado nada: cancélalo en vez de cerrarlo.';
  cerrarOrigen({ doc: { quien }, cuando }, clase, o);
  L.registrar(E, { tipo: 'aviso', bodega, frase: `cerró lo pendiente de ${o.titulo}` }, quien, cuando);
  return null;
}

// ---------- lo que ve la tablet ----------
/** Solo lo de su bodega y sin nada de dinero. Con esto trabaja también sin internet. */
export function vistaPos(E, tablet) {
  G.completarPos(E);
  const b = tablet.bodega;
  return {
    empresa: E.empresa, bodega: b, tablet: { id: tablet.id, nombre: tablet.nombre, bodega: b }, bodegas: [...E.bodegas], areas: { [b]: areasDe(E, b) },
    empleados: G.gentePos(E, b).map(({ id, nombre, puesto, rol, bodegas, pin }) => ({ id, nombre, puesto, rol, bodegas, pin, activo: true })),
    rolesPos: structuredClone(E.rolesPos),
    productos: E.productos.map(p => ({ id: p.id, nombre: p.nombre, codigo: p.codigo ?? '', qr: p.qr ?? '', proveedorId: p.proveedorId ?? null, unidad: p.unidad ?? '', minimo: p.minimo ?? 0, costo: 0, precio: 0,
      stock: { ...p.stock }, lugar: { ...p.lugar }, campos: { ...p.campos }, ...(p.empaque && { empaque: { ...p.empaque } }), ...(p.foto && { foto: p.foto }),
      ...(p.lotes && { lotes: p.lotes.filter(l => l.bodega === b).map(({ rebaja, ...l }) => ({ ...l })) }), ...(p.vence && { vence: p.vence, lote: p.lote ?? '' }) })),
    entregas: (E.entregas ?? []).filter(a => a.bodega === b && a.estado === 'pendiente').map(a => structuredClone(a)),
    pedidos: E.pedidos.filter(o => o.bodega === b && porLlegar(o)).map(o => ({ id: o.id, numero: o.numero, tipo: o.tipo, bodega: b, estado: o.estado, proveedorId: o.proveedorId, llega: o.llega ?? '',
      lineas: o.lineas.map(l => ({ productoId: l.productoId, cantidad: l.cantidad, costo: 0, ...(l.parcial && { parcial: l.parcial }) })), historia: (o.historia ?? []).map(({ accion, quien, fecha }) => ({ accion, quien, fecha })), mensajes: [] })),
    traslados: E.traslados.filter(t => !t.recibido && (t.a === b || t.de === b)).map(t => structuredClone(t)),
    apartados: E.apartados.filter(a => a.bodega === b).map(a => ({ id: a.id, productoId: a.productoId, bodega: b, cantidad: a.cantidad })),
    proveedores: E.proveedores.map(v => ({ id: v.id, nombre: v.nombre })),
    clientes: (E.clientes ?? []).map(x => ({ id: x.id, nombre: x.nombre })),
    documentos: E.documentos.filter(d => d.bodega === b).slice(-150).map(d => structuredClone(d)),
    diferencias: [], movimientos: [], ventas: [], incidentes: [], avisos: [], bajas: [], cuentas: [],
  };
}
